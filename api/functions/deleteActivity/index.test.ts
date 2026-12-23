import { beforeEach, describe, expect, it, vi } from "bun:test";
import type { HttpRequest } from "@azure/functions";

vi.mock("@azure/functions", () => ({
  app: { http: vi.fn() },
}));

vi.mock("../../firebase/firebase", () => ({
  auth: { verifyIdToken: vi.fn() },
  database: { ref: vi.fn() },
}));

vi.mock("../../authorization/firebaseAuthorization", () => ({
  getUserId: vi.fn(async () => "user-1"),
}));

const { deleteActivityFromDB, ActivityNotFoundError } = vi.hoisted(() => {
  class MockActivityNotFoundError extends Error {
    constructor(id: string) {
      super(`Unable to find activity with id ${id}`);
      this.name = "ActivityNotFoundError";
    }
  }
  return {
    deleteActivityFromDB: vi.fn(),
    ActivityNotFoundError: MockActivityNotFoundError,
  };
});

vi.mock("../../database/firebaseDB", () => ({
  ActivityNotFoundError,
  firebaseDB: {
    deleteActivity: deleteActivityFromDB,
  },
}));

import { deleteActivity } from "./index";

function makeRequest(activityId = "act-1"): HttpRequest {
  return {
    params: { activityId },
    headers: {
      get: (name: string) => (name === "x-auth-token" ? "valid-token" : null),
    },
  } as unknown as HttpRequest;
}

describe("deleteActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 404 when the activity does not exist", async () => {
    deleteActivityFromDB.mockRejectedValueOnce(
      new ActivityNotFoundError("missing")
    );

    const response = await deleteActivity(makeRequest("missing"));

    expect(response.status).toBe(404);
    expect(response.body).toBe("Unable to find activity with id missing");
  });

  it("returns a generic 500 on unexpected database errors without leaking internals", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    deleteActivityFromDB.mockRejectedValueOnce(
      new Error("Firebase internal timeout")
    );

    const response = await deleteActivity(makeRequest("act-1"));

    expect(response.status).toBe(500);
    expect(response.body).toBe("Internal server error");
    errorSpy.mockRestore();
  });
});
