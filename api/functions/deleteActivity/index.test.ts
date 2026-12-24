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

import type { RateLimitResult } from "../../rateLimit/rateLimiter";

const { checkRateLimit } = vi.hoisted(() => ({
  checkRateLimit: vi.fn<() => Promise<RateLimitResult>>(async () => ({
    allowed: true,
  })),
}));

vi.mock("../../rateLimit/rateLimiter", () => ({
  checkRateLimit,
  getRateLimitHeaders: vi.fn(() => ({ "Retry-After": "42" })),
}));

const { deleteActivityFromDB } = vi.hoisted(() => ({
  deleteActivityFromDB: vi.fn(),
}));

vi.mock("../../database/firebaseDB", () => ({
  firebaseDB: {
    deleteActivity: deleteActivityFromDB,
  },
}));

import { ActivityNotFoundError } from "../../database/errors";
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
    checkRateLimit.mockResolvedValue({ allowed: true });
  });

  it("enforces rate limiting before deleting", async () => {
    checkRateLimit.mockResolvedValueOnce({
      allowed: false,
      retryAfterMs: 42_000,
    });

    const response = await deleteActivity(makeRequest("act-1"));

    expect(response.status).toBe(429);
    expect(response.headers).toEqual({ "Retry-After": "42" });
    expect(deleteActivityFromDB).not.toHaveBeenCalled();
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
