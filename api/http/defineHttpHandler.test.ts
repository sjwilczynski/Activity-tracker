import { beforeEach, describe, expect, it, vi } from "bun:test";
import { app, HttpRequest } from "@azure/functions";
import { ActivityNameConflict } from "../../shared/activity-names";
import {
  ActivityNotFoundError,
  CategoryNotFoundError,
} from "../database/errors";

const { verifyIdToken, checkRateLimit } = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  checkRateLimit: vi.fn(),
}));

const registerHttp = vi.spyOn(app, "http").mockImplementation(() => {});

vi.mock("../firebase/firebase", () => ({
  auth: { verifyIdToken },
  database: { ref: vi.fn() },
}));

vi.mock("../rateLimit/rateLimiter", () => ({
  checkRateLimit,
  getRateLimitHeaders: (result: { allowed: boolean; retryAfterMs?: number }) =>
    result.allowed
      ? {}
      : { "Retry-After": String(Math.ceil((result.retryAfterMs ?? 0) / 1000)) },
}));

import {
  defineHttpHandler,
  HttpBadRequestError,
  requireRouteParam,
} from "./defineHttpHandler";

function makeRequest({
  method = "POST",
  token = "valid-token",
  body,
  params,
}: {
  method?: string;
  token?: string | null;
  body?: string;
  params?: Record<string, string>;
} = {}) {
  const headers: Record<string, string> = {};
  if (token !== null) headers["x-auth-token"] = token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return new HttpRequest({
    method,
    url: "http://localhost/api/test",
    headers,
    params,
    ...(body === undefined ? {} : { body: { string: body } }),
  });
}

describe("defineHttpHandler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyIdToken.mockResolvedValue({ uid: "user-1" });
    checkRateLimit.mockResolvedValue({ allowed: true });
  });

  it("registers the function name, preserves handler.name, and enforces auth before body parsing or rate limits", async () => {
    const parseBody = vi.fn(() => ({ valid: true as const, data: { ok: 1 } }));
    const run = vi.fn(async () => ({ status: 200 }));

    const handler = defineHttpHandler({
      name: "sampleMutation",
      methods: ["POST"],
      route: "sample",
      parseBody,
      handler: run,
    });

    expect(handler.name).toBe("sampleMutation");
    expect(registerHttp).toHaveBeenCalledWith(
      "sampleMutation",
      expect.objectContaining({
        methods: ["POST"],
        authLevel: "anonymous",
        route: "sample",
        handler,
      })
    );

    const leakedJwt = "eyJhbGciOiJSUzI1NiJ9.secret-payload.signature";
    verifyIdToken.mockRejectedValueOnce(new Error(`Bad token ${leakedJwt}`));

    const response = await handler(
      makeRequest({ token: leakedJwt, body: "{not valid json" })
    );

    expect(response).toEqual({ status: 401, body: "Unauthorized" });
    expect(response.body).not.toContain(leakedJwt);
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(parseBody).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("rejects empty or whitespace auth tokens without calling Firebase", async () => {
    const handler = defineHttpHandler({
      name: "blankTokenCheck",
      methods: ["GET"],
      route: "blank",
      handler: async () => ({ status: 200 }),
    });

    expect(await handler(makeRequest({ method: "GET", token: "   " }))).toEqual(
      { status: 401, body: "Unauthorized" }
    );
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("rate-limits mutating methods by default before parsing JSON, and skips GET unless opted in", async () => {
    const readHandler = defineHttpHandler({
      name: "sampleRead",
      methods: ["GET"],
      route: "read",
      handler: async () => ({ status: 200 }),
    });
    const exportHandler = defineHttpHandler({
      name: "sampleExport",
      methods: ["GET"],
      route: "export",
      rateLimit: true,
      handler: async () => ({ status: 200 }),
    });
    const deleteHandler = defineHttpHandler({
      name: "sampleDelete",
      methods: ["DELETE"],
      route: "item",
      parseBody: (raw) => ({ valid: true, data: raw }),
      handler: async () => ({ status: 204 }),
    });

    expect((await readHandler(makeRequest({ method: "GET" }))).status).toBe(
      200
    );
    expect(checkRateLimit).not.toHaveBeenCalled();

    checkRateLimit.mockResolvedValueOnce({
      allowed: false,
      retryAfterMs: 12_500,
    });
    expect(await exportHandler(makeRequest({ method: "GET" }))).toEqual({
      status: 429,
      headers: { "Retry-After": "13" },
      body: "Too many requests. Please try again later.",
    });

    checkRateLimit.mockResolvedValueOnce({
      allowed: false,
      retryAfterMs: 3_000,
    });
    expect(
      await deleteHandler(
        makeRequest({ method: "DELETE", body: "{malformed-json" })
      )
    ).toEqual({
      status: 429,
      headers: { "Retry-After": "3" },
      body: "Too many requests. Please try again later.",
    });
  });

  it("maps domain errors to 400, 404, 409, and unexpected errors to generic 500 without leaking internals", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const throwError = vi.fn<() => Promise<never>>();

    const handler = defineHttpHandler({
      name: "errorMapping",
      methods: ["GET"],
      route: "errors/{id}",
      handler: async ({ request }) => {
        if (request.params.id === "missing-param") {
          requireRouteParam(request, "other");
        }
        return await throwError();
      },
    });

    expect(
      await handler(
        makeRequest({ method: "GET", params: { id: "missing-param" } })
      )
    ).toEqual({ status: 400, body: "Missing other route parameter." });

    throwError.mockRejectedValueOnce(new HttpBadRequestError("Bad limit"));
    expect(await handler(makeRequest({ method: "GET" }))).toEqual({
      status: 400,
      body: "Bad limit",
    });

    throwError.mockRejectedValueOnce(new ActivityNotFoundError("act-9"));
    expect(await handler(makeRequest({ method: "GET" }))).toEqual({
      status: 404,
      body: "Unable to find activity with id act-9",
    });

    throwError.mockRejectedValueOnce(new CategoryNotFoundError("cat-9"));
    expect(await handler(makeRequest({ method: "GET" }))).toEqual({
      status: 404,
      body: "Unable to find category with id cat-9",
    });

    throwError.mockRejectedValueOnce(
      new ActivityNameConflict("Already belongs to another category")
    );
    expect(await handler(makeRequest({ method: "GET" }))).toEqual({
      status: 409,
      body: "Already belongs to another category",
    });

    throwError.mockRejectedValueOnce(
      new Error("SENSITIVE_DB_URL=https://secret.firebaseio.com")
    );
    const unexpected = await handler(makeRequest({ method: "GET" }));
    expect(unexpected).toEqual({ status: 500, body: "Internal server error" });
    expect(unexpected.body).not.toContain("SENSITIVE_DB_URL");

    errorSpy.mockRestore();
  });
});
