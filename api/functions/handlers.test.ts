import { beforeEach, describe, expect, it, vi } from "bun:test";
import { HttpRequest } from "@azure/functions";
import { ActivityNameConflict } from "../../shared/activity-names";
import {
  ActivityNotFoundError,
  CategoryNotFoundError,
} from "../database/errors";

const { verifyIdToken, checkRateLimit, db } = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  checkRateLimit: vi.fn(),
  db: {
    getActivities: vi.fn(),
    getCategories: vi.fn(),
    getPreferences: vi.fn(),
    setPreferences: vi.fn(),
    addActivities: vi.fn(),
    getActivityCount: vi.fn(),
    editActivity: vi.fn(),
    deleteActivity: vi.fn(),
    deleteAllActivities: vi.fn(),
    addCategory: vi.fn(),
    getCategoryCount: vi.fn(),
    editCategory: vi.fn(),
    deleteCategory: vi.fn(),
    deleteAllCategories: vi.fn(),
    addActivityNameToCategory: vi.fn(),
    bulkAssignCategory: vi.fn(),
    bulkReassignCategory: vi.fn(),
    deleteActivitiesByCategory: vi.fn(),
  },
}));

vi.mock("../firebase/firebase", () => ({
  auth: { verifyIdToken },
  database: { ref: vi.fn() },
}));

vi.mock("../rateLimit/rateLimiter", () => ({
  checkRateLimit,
  getRateLimitHeaders: () => ({ "Retry-After": "15" }),
}));

vi.mock("../database/firebaseDB", () => ({
  ActivityNotFoundError,
  CategoryNotFoundError,
  firebaseDB: db,
}));

import { LIMITS } from "../validation/constants";
import { addActivity } from "./addActivity";
import { addActivityNameToCategory } from "./addActivityNameToCategory";
import { addCategory } from "./addCategory";
import { assignCategory } from "./assignCategory";
import { deleteActivities } from "./deleteActivities";
import { deleteActivitiesByCategory } from "./deleteActivitiesByCategory";
import { deleteCategories } from "./deleteCategories";
import { deleteCategory } from "./deleteCategory";
import { editActivity } from "./editActivity";
import { editCategory } from "./editCategory";
import { getActivities } from "./getActivities";
import { getCategories } from "./getCategories";
import { getPreferences } from "./getPreferences";
import { reassignCategory } from "./reassignCategory";
import { setPreferences } from "./setPreferences";

function req({
  method = "GET",
  url = "http://localhost/api/test",
  token = "valid-token",
  params,
  body,
}: {
  method?: string;
  url?: string;
  token?: string | null;
  params?: Record<string, string>;
  body?: unknown;
} = {}) {
  const headers: Record<string, string> = {};
  if (token !== null) headers["x-auth-token"] = token;
  const serialized =
    typeof body === "string"
      ? body
      : body !== undefined
        ? JSON.stringify(body)
        : undefined;
  if (serialized !== undefined) headers["Content-Type"] = "application/json";
  return new HttpRequest({
    method,
    url,
    headers,
    params,
    ...(serialized === undefined ? {} : { body: { string: serialized } }),
  });
}

describe("HTTP handler contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyIdToken.mockResolvedValue({ uid: "user-1" });
    checkRateLimit.mockResolvedValue({ allowed: true });
  });

  describe("getActivities & getCategories", () => {
    it.each(["0", "-5", "abc", "1.5", "10abc", "999999999999999999999"])(
      "rejects malformed limit query %j with 400",
      async (limit) => {
        const response = await getActivities(
          req({ url: `http://localhost/api/activities?limit=${limit}` })
        );
        expect(response.status).toBe(400);
        expect(db.getActivities).not.toHaveBeenCalled();
      }
    );

    it("caps valid positive limit at MAX_ACTIVITIES_PER_USER and maps records", async () => {
      db.getActivities.mockResolvedValueOnce({
        a1: {
          name: "Running",
          date: "2026-01-01",
          categoryId: "c1",
          active: true,
        },
      });

      const response = await getActivities(
        req({ url: "http://localhost/api/activities?limit=999999" })
      );

      expect(response.status).toBe(200);
      expect(db.getActivities).toHaveBeenCalledWith(
        "user-1",
        LIMITS.MAX_ACTIVITIES_PER_USER
      );
      expect(response.jsonBody).toEqual([
        {
          id: "a1",
          name: "Running",
          date: "2026-01-01",
          categoryId: "c1",
          active: true,
        },
      ]);
    });

    it("returns generic 500 when getActivities or getCategories database reads fail", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      db.getActivities.mockRejectedValueOnce(new Error("RTDB unreachable"));
      db.getCategories.mockRejectedValueOnce(new Error("RTDB unreachable"));

      expect(await getActivities(req())).toEqual({
        status: 500,
        body: "Internal server error",
      });
      expect(await getCategories(req())).toEqual({
        status: 500,
        body: "Internal server error",
      });
      errorSpy.mockRestore();
    });
  });

  describe("auth-before-body parsing", () => {
    it("returns 401 instead of 400 for unauthenticated malformed JSON on addActivity and addCategory", async () => {
      verifyIdToken.mockRejectedValue(new Error("invalid"));

      expect(
        await addActivity(
          req({ method: "POST", token: "bad-jwt", body: "{invalid" })
        )
      ).toEqual({ status: 401, body: "Unauthorized" });

      expect(
        await addCategory(
          req({ method: "POST", token: "bad-jwt", body: "{invalid" })
        )
      ).toEqual({ status: 401, body: "Unauthorized" });
    });
  });

  describe("delete endpoints rate limiting and error mapping", () => {
    it("enforces rate limiting on deleteActivities, deleteCategories, and deleteCategory", async () => {
      checkRateLimit.mockResolvedValue({
        allowed: false,
        retryAfterMs: 15_000,
      });

      expect(await deleteActivities(req({ method: "DELETE" }))).toMatchObject({
        status: 429,
        headers: { "Retry-After": "15" },
      });
      expect(await deleteCategories(req({ method: "DELETE" }))).toMatchObject({
        status: 429,
        headers: { "Retry-After": "15" },
      });
      expect(
        await deleteCategory(
          req({ method: "DELETE", params: { categoryId: "cat-1" } })
        )
      ).toMatchObject({ status: 429, headers: { "Retry-After": "15" } });

      expect(db.deleteAllActivities).not.toHaveBeenCalled();
      expect(db.deleteAllCategories).not.toHaveBeenCalled();
      expect(db.deleteCategory).not.toHaveBeenCalled();
    });

    it("returns 404 only on CategoryNotFoundError and generic 500 on unexpected DB errors for deleteCategory and editCategory", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const validCategory = {
        name: "Sports",
        description: "",
        active: true,
        activityNames: [],
      };

      db.deleteCategory.mockRejectedValueOnce(
        new CategoryNotFoundError("c404")
      );
      expect(
        await deleteCategory(
          req({ method: "DELETE", params: { categoryId: "c404" } })
        )
      ).toEqual({ status: 404, body: "Unable to find category with id c404" });

      db.deleteCategory.mockRejectedValueOnce(
        new Error("firebase://internal-secret")
      );
      expect(
        await deleteCategory(
          req({ method: "DELETE", params: { categoryId: "c1" } })
        )
      ).toEqual({ status: 500, body: "Internal server error" });

      db.editCategory.mockRejectedValueOnce(new CategoryNotFoundError("c404"));
      expect(
        await editCategory(
          req({
            method: "PUT",
            params: { categoryId: "c404" },
            body: validCategory,
          })
        )
      ).toEqual({ status: 404, body: "Unable to find category with id c404" });

      db.editCategory.mockRejectedValueOnce(
        new Error("firebase://internal-secret")
      );
      expect(
        await editCategory(
          req({
            method: "PUT",
            params: { categoryId: "c1" },
            body: validCategory,
          })
        )
      ).toEqual({ status: 500, body: "Internal server error" });

      errorSpy.mockRestore();
    });
  });

  describe("addActivityNameToCategory", () => {
    it("maps CategoryNotFoundError to 404, ActivityNameConflict to 409, and DB failure to 500", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      db.addActivityNameToCategory.mockRejectedValueOnce(
        new CategoryNotFoundError("missing")
      );
      expect(
        await addActivityNameToCategory(
          req({
            method: "POST",
            params: { categoryId: "missing" },
            body: { activityName: "Running" },
          })
        )
      ).toEqual({
        status: 404,
        body: "Unable to find category with id missing",
      });

      db.addActivityNameToCategory.mockRejectedValueOnce(
        new ActivityNameConflict(
          'Activity name "Running" already belongs to category "Sports"'
        )
      );
      expect(
        await addActivityNameToCategory(
          req({
            method: "POST",
            params: { categoryId: "cat-2" },
            body: { activityName: "Running" },
          })
        )
      ).toEqual({
        status: 409,
        body: 'Activity name "Running" already belongs to category "Sports"',
      });

      db.addActivityNameToCategory.mockResolvedValueOnce(undefined);
      expect(
        await addActivityNameToCategory(
          req({
            method: "POST",
            params: { categoryId: "cat-2" },
            body: { activityName: "  Running  " },
          })
        )
      ).toEqual({ status: 200, body: "Activity name added to category" });
      expect(db.addActivityNameToCategory).toHaveBeenCalledWith(
        "user-1",
        "cat-2",
        "Running"
      );

      db.addActivityNameToCategory.mockRejectedValueOnce(
        new Error("unexpected error containing not found in message")
      );
      expect(
        await addActivityNameToCategory(
          req({
            method: "POST",
            params: { categoryId: "cat-2" },
            body: { activityName: "Running" },
          })
        )
      ).toEqual({ status: 500, body: "Internal server error" });

      errorSpy.mockRestore();
    });
  });

  describe("remaining mutation and preference handlers", () => {
    it("forwards validated arguments to the database for editActivity, category bulk ops, and preferences", async () => {
      db.editActivity.mockResolvedValueOnce(undefined);
      expect(
        await editActivity(
          req({
            method: "PUT",
            params: { activityId: "a1" },
            body: { name: "Running", date: "2026-01-01" },
          })
        )
      ).toEqual({ status: 204 });
      expect(db.editActivity).toHaveBeenCalledWith("user-1", "a1", {
        name: "Running",
        date: "2026-01-01",
      });

      db.bulkAssignCategory.mockResolvedValueOnce(undefined);
      expect(
        await assignCategory(
          req({
            method: "POST",
            body: { activityName: "Running", categoryId: "c1" },
          })
        )
      ).toEqual({ status: 200, jsonBody: { ok: true } });
      expect(db.bulkAssignCategory).toHaveBeenCalledWith(
        "user-1",
        "Running",
        "c1"
      );

      db.bulkReassignCategory.mockResolvedValueOnce(undefined);
      expect(
        await reassignCategory(
          req({
            method: "POST",
            body: { fromCategoryId: "c1", toCategoryId: "c2" },
          })
        )
      ).toEqual({ status: 200, jsonBody: { ok: true } });
      expect(db.bulkReassignCategory).toHaveBeenCalledWith(
        "user-1",
        "c1",
        "c2"
      );

      db.deleteActivitiesByCategory.mockResolvedValueOnce(3);
      expect(
        await deleteActivitiesByCategory(
          req({ method: "POST", body: { categoryId: "c1" } })
        )
      ).toEqual({ status: 200, jsonBody: { deleted: 3 } });
      expect(db.deleteActivitiesByCategory).toHaveBeenCalledWith(
        "user-1",
        "c1"
      );

      const prefs = {
        groupByCategory: true,
        funAnimations: false,
        isLightTheme: true,
      };
      db.getPreferences.mockResolvedValueOnce(prefs);
      expect(await getPreferences(req())).toEqual({
        status: 200,
        jsonBody: prefs,
      });
      expect(db.getPreferences).toHaveBeenCalledWith("user-1");

      db.setPreferences.mockResolvedValueOnce(undefined);
      expect(await setPreferences(req({ method: "PUT", body: prefs }))).toEqual(
        { status: 200, body: "Preferences saved" }
      );
      expect(db.setPreferences).toHaveBeenCalledWith("user-1", prefs);
    });
  });
});
