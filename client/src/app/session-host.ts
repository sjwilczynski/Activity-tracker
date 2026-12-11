import {
  createBrowserHistory,
  type RouterHistory,
} from "@tanstack/react-router";
import type { User } from "../auth/AuthContext";
import type { AuthAdapter } from "../auth/types";
import { createAppRouter, type AppRouter } from "./router";
import { Route as AuthenticatedRoute } from "./routes/_authenticated";
import { Route as ActivityListRoute } from "./routes/_authenticated.activity-list";
import { Route as ChartsRoute } from "./routes/_authenticated.charts";
import { Route as CompareRoute } from "./routes/_authenticated.compare";
import { Route as SettingsRoute } from "./routes/_authenticated.settings";
import { Route as WelcomeRoute } from "./routes/_authenticated.welcome";
import { Route as LoginRoute } from "./routes/login";
import type { FileRouteTypes } from "./routeTree.gen";
import { createSession } from "./session";

type PreloadableRoute = {
  options: { component?: { preload?: () => Promise<void> | undefined } };
};

const ROUTE_PRELOADS: Record<
  FileRouteTypes["fullPaths"],
  { requiresAuth: boolean; routes: readonly PreloadableRoute[] }
> = {
  "/": { requiresAuth: true, routes: [AuthenticatedRoute, WelcomeRoute] },
  "/welcome": {
    requiresAuth: true,
    routes: [AuthenticatedRoute, WelcomeRoute],
  },
  "/activity-list": {
    requiresAuth: true,
    routes: [AuthenticatedRoute, ActivityListRoute],
  },
  "/charts": { requiresAuth: true, routes: [AuthenticatedRoute, ChartsRoute] },
  "/compare": {
    requiresAuth: true,
    routes: [AuthenticatedRoute, CompareRoute],
  },
  "/settings": {
    requiresAuth: true,
    routes: [AuthenticatedRoute, SettingsRoute],
  },
  "/login": { requiresAuth: false, routes: [LoginRoute] },
};

function invokePreload(route: PreloadableRoute): Promise<void> {
  try {
    return Promise.resolve(route.options.component?.preload?.());
  } catch (error: unknown) {
    return Promise.reject(
      error instanceof Error ? error : new Error(String(error))
    );
  }
}

// Preload split component chunks while auth initializes, without creating a
// QueryClient/Router or running beforeLoad/loaders.
function preloadRouteComponents(
  pathname: string,
  hasSessionHint: boolean
): void {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (!Object.hasOwn(ROUTE_PRELOADS, normalized)) return;
  const entry = ROUTE_PRELOADS[normalized as FileRouteTypes["fullPaths"]];
  if (entry.requiresAuth && !hasSessionHint) return;
  void Promise.all(entry.routes.map(invokePreload)).catch((error: unknown) => {
    console.error("Initial route component preload failed", error);
  });
}

type Runtime = { session: ReturnType<typeof createSession>; router: AppRouter };
type Snapshot = {
  generation: number;
  runtime: Runtime | null;
  user: User | null;
  error: Error | null;
};

export function createSessionHost(auth: AuthAdapter, history?: RouterHistory) {
  let activeHistory = history;
  let snapshot: Snapshot = {
    generation: 0,
    runtime: null,
    user: null,
    error: null,
  };
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const retire = () => {
    snapshot.runtime?.session.dispose();
    snapshot.runtime?.router.clearCache();
  };
  const update = () => {
    const user = auth.getUser();
    if (
      snapshot.runtime &&
      (snapshot.user?.uid ?? null) === (user?.uid ?? null)
    ) {
      snapshot = { ...snapshot, user };
      emit();
      return;
    }
    retire();
    const session = createSession(auth);
    const router = createAppRouter(
      {
        queryClient: session.queryClient,
        authService: session.authService,
        getAuthToken: session.getAuthToken,
      },
      activeHistory
    );
    snapshot = {
      generation: snapshot.generation + 1,
      runtime: { session, router },
      user,
      error: null,
    };
    emit();
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start() {
      activeHistory = history ?? createBrowserHistory();
      preloadRouteComponents(
        activeHistory.location.pathname,
        auth.hasSessionHint?.() ?? false
      );
      let active = true;
      let ready = false;
      const unsubscribe = auth.onAuthStateChanged(() => {
        if (active && ready) update();
      });
      void auth.waitForAuth().then(
        () => {
          if (!active) return;
          ready = true;
          update();
        },
        (error: unknown) => {
          if (!active) return;
          snapshot = {
            ...snapshot,
            error:
              error instanceof Error
                ? error
                : new Error("Authentication initialization failed"),
          };
          emit();
        }
      );
      return () => {
        active = false;
        unsubscribe();
        retire();
        if (!history) activeHistory?.destroy();
        snapshot = {
          generation: snapshot.generation + 1,
          runtime: null,
          user: null,
          error: null,
        };
        emit();
      };
    },
  };
}
