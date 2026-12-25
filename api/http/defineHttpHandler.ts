import {
  app,
  type HttpMethod,
  type HttpRequest,
  type HttpResponseInit,
} from "@azure/functions";
import { ActivityNameConflict } from "../../shared/activity-names";
import { getUserId } from "../authorization/firebaseAuthorization";
import {
  ActivityNotFoundError,
  CategoryNotFoundError,
} from "../database/errors";
import { checkRateLimit, getRateLimitHeaders } from "../rateLimit/rateLimiter";

export class HttpBadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HttpBadRequestError";
  }
}

export function requireRouteParam(
  request: HttpRequest,
  paramName: string
): string {
  const value = request.params[paramName];
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpBadRequestError(`Missing ${paramName} route parameter.`);
  }
  return value;
}

type ValidationOutcome<T> =
  | { valid: true; data?: T }
  | { valid: false; error: string };

type HandlerContext<TBody> = {
  userId: string;
  request: HttpRequest;
  body: TBody;
};

type HttpHandlerConfig<TBody> = {
  name: string;
  methods: HttpMethod[];
  route: string;
  /** Defaults to true for non-GET methods and false for GET. */
  rateLimit?: boolean;
  /** Parses and validates the JSON body after authentication and rate limiting. */
  parseBody?: (raw: unknown) => ValidationOutcome<TBody>;
  handler: (context: HandlerContext<TBody>) => Promise<HttpResponseInit>;
};

export function defineHttpHandler<TBody = undefined>(
  config: HttpHandlerConfig<TBody>
): (request: HttpRequest) => Promise<HttpResponseInit> {
  const shouldRateLimit =
    config.rateLimit ?? config.methods.some((method) => method !== "GET");

  const httpHandler = async (
    request: HttpRequest
  ): Promise<HttpResponseInit> => {
    let userId: string;
    try {
      userId = await getUserId(request.headers.get("x-auth-token"));
    } catch {
      return { status: 401, body: "Unauthorized" };
    }

    try {
      if (shouldRateLimit) {
        const rateLimitResult = await checkRateLimit(userId);
        if (!rateLimitResult.allowed) {
          return {
            status: 429,
            headers: getRateLimitHeaders(rateLimitResult),
            body: "Too many requests. Please try again later.",
          };
        }
      }

      let body = undefined as TBody;
      if (config.parseBody) {
        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return { status: 400, body: "Invalid JSON body" };
        }

        const validation = config.parseBody(rawBody);
        if (!validation.valid) {
          return { status: 400, body: validation.error };
        }
        body = validation.data as TBody;
      }

      return await config.handler({ userId, request, body });
    } catch (err) {
      if (err instanceof HttpBadRequestError) {
        return { status: 400, body: err.message };
      }
      if (
        err instanceof ActivityNotFoundError ||
        err instanceof CategoryNotFoundError
      ) {
        return { status: 404, body: err.message };
      }
      if (err instanceof ActivityNameConflict) {
        return { status: 409, body: err.message };
      }
      console.error(`${config.name} error:`, err);
      return { status: 500, body: "Internal server error" };
    }
  };

  Object.defineProperty(httpHandler, "name", { value: config.name });

  app.http(config.name, {
    methods: config.methods,
    authLevel: "anonymous",
    route: config.route,
    handler: httpHandler,
  });

  return httpHandler;
}
