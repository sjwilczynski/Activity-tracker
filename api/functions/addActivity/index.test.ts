import { beforeEach, describe, expect, it, vi } from "bun:test";
import type { HttpRequest } from "@azure/functions";

// These modules transitively import firebase/firebase.ts, which calls
// initializeApp() at load time and would crash without real credentials, so
// they must be stubbed. firebase/firebase is also mocked directly so the test
// stays safe if index.ts (or a helper) ever imports it directly.
// validateActivityBatch is pure and is intentionally NOT mocked — the test
// exercises the real validation path with valid data.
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

vi.mock("../../rateLimit/rateLimiter", () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true })),
  getRateLimitHeaders: vi.fn(() => ({})),
}));

const { addActivities, getActivityCount } = vi.hoisted(() => ({
  addActivities: vi.fn(),
  getActivityCount: vi.fn(async () => 0),
}));

vi.mock("../../database/firebaseDB", () => ({
  firebaseDB: {
    getActivityCount,
    addActivities,
  },
}));

import { LIMITS } from "../../validation/constants";
import { addActivity } from "./index";

const validActivities = [{ name: "Running", date: "2024-01-01" }];

function makeRequest(body: unknown = validActivities): HttpRequest {
  return {
    json: async () => body,
    headers: {
      get: (name: string) => (name === "x-auth-token" ? "valid-token" : null),
    },
  } as unknown as HttpRequest;
}

describe("addActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActivityCount.mockResolvedValue(0);
  });

  it("returns newly created activity records with their generated IDs", async () => {
    const created = [
      { id: "-Nabc123", name: "Running", date: "2024-01-01", timeSpent: 30 },
    ];
    addActivities.mockResolvedValueOnce(created);

    const response = await addActivity(
      makeRequest([{ name: "Running", date: "2024-01-01", timeSpent: 30 }])
    );

    expect(response.status).toBe(200);
    expect(response.jsonBody).toEqual(created);
    expect(addActivities).toHaveBeenCalledWith("user-1", [
      { name: "Running", date: "2024-01-01", timeSpent: 30 },
    ]);
  });

  it("rejects additions that would exceed the per-user activity limit", async () => {
    getActivityCount.mockResolvedValueOnce(LIMITS.MAX_ACTIVITIES_PER_USER);

    const response = await addActivity(makeRequest());

    expect(response.status).toBe(400);
    expect(response.body).toContain(String(LIMITS.MAX_ACTIVITIES_PER_USER));
    expect(addActivities).not.toHaveBeenCalled();
  });

  it("returns a generic 500 body without leaking the internal error message", async () => {
    const internalMessage =
      "Firebase connection string: postgres://admin:super-secret@db";
    addActivities.mockRejectedValueOnce(new Error(internalMessage));

    const response = await addActivity(makeRequest());

    expect(response.status).toBe(500);
    expect(response.body).toBe("Internal server error");
    expect(response.body).not.toContain(internalMessage);
  });
});
