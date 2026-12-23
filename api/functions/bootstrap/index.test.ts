import { beforeEach, describe, expect, it, vi } from "bun:test";
import { HttpRequest } from "@azure/functions";

const { getUserId, getUserData } = vi.hoisted(() => ({
  getUserId: vi.fn(),
  getUserData: vi.fn(),
}));

vi.mock("../../firebase/firebase", () => ({
  auth: {},
  database: { ref: vi.fn() },
}));

vi.mock("../../authorization/firebaseAuthorization", () => ({
  getUserId,
}));

vi.mock("../../database/firebaseDB", () => ({
  firebaseDB: { getUserData },
}));

import { bootstrap } from "./index";

function request(token?: string) {
  return new HttpRequest({
    method: "GET",
    url: "http://localhost/api/bootstrap",
    headers: token === undefined ? {} : { "x-auth-token": token },
  });
}

describe("GET /api/bootstrap", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 when authentication fails", async () => {
    getUserId.mockRejectedValueOnce(new Error("Invalid token"));

    expect(await bootstrap(request("bad"))).toEqual({
      status: 401,
      body: "Unauthorized",
    });
    expect(getUserData).not.toHaveBeenCalled();
  });

  it("returns mapped activities, categories, and preferences from a single user read", async () => {
    getUserId.mockResolvedValueOnce("user-1");
    getUserData.mockResolvedValueOnce({
      activities: {
        a1: { date: "2026-05-01", name: "Running", timeSpent: 30 },
      },
      categories: {
        c1: {
          name: "Sports",
          description: "",
          active: true,
          activityNames: ["Running"],
        },
      },
      preferences: {
        groupByCategory: true,
        funAnimations: false,
        isLightTheme: false,
      },
    });

    const response = await bootstrap(request("valid-token"));
    expect(response).toEqual({
      status: 200,
      jsonBody: {
        activities: [
          { id: "a1", date: "2026-05-01", name: "Running", timeSpent: 30 },
        ],
        categories: [
          {
            id: "c1",
            name: "Sports",
            description: "",
            active: true,
            activityNames: ["Running"],
          },
        ],
        preferences: {
          groupByCategory: true,
          funAnimations: false,
          isLightTheme: false,
        },
      },
    });
    expect(getUserData).toHaveBeenCalledOnce();
    expect(getUserData).toHaveBeenCalledWith("user-1");
  });

  it("returns 500 when the database read fails", async () => {
    getUserId.mockResolvedValueOnce("user-1");
    getUserData.mockRejectedValueOnce(new Error("DB down"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await bootstrap(request("valid-token"))).toEqual({
      status: 500,
      body: "Internal server error",
    });

    errorSpy.mockRestore();
  });
});
