import { http, HttpResponse } from "msw";
import { DEFAULT_PREFERENCES } from "../../../../shared/types";

/**
 * Composes `/api/bootstrap` by querying the individual MSW endpoints so
 * per-story overrides of `/api/activities`, `/api/categories`, and
 * `/api/preferences` automatically flow through bootstrap.
 */
export const bootstrapHandlers = [
  http.get("*/api/bootstrap", async ({ request }) => {
    const authHeader = request.headers.get("x-auth-token");
    if (!authHeader) {
      return new HttpResponse(null, { status: 401 });
    }

    const origin = new URL(request.url).origin;
    const headers = { "x-auth-token": authHeader };

    const [activitiesRes, categoriesRes, preferencesRes] = await Promise.all([
      fetch(`${origin}/api/activities`, { headers }),
      fetch(`${origin}/api/categories`, { headers }),
      fetch(`${origin}/api/preferences`, { headers }),
    ]);

    if (!activitiesRes.ok) {
      return new HttpResponse(null, { status: activitiesRes.status });
    }
    if (!categoriesRes.ok) {
      return new HttpResponse(null, { status: categoriesRes.status });
    }

    const preferences =
      preferencesRes.status === 404
        ? DEFAULT_PREFERENCES
        : preferencesRes.ok
          ? await preferencesRes.json()
          : DEFAULT_PREFERENCES;

    const [activities, categories] = await Promise.all([
      activitiesRes.json(),
      categoriesRes.json(),
    ]);

    return HttpResponse.json({ activities, categories, preferences });
  }),
];
