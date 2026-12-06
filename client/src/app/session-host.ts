import {
  createBrowserHistory,
  type RouterHistory,
} from "@tanstack/react-router";
import type { User } from "../auth/AuthContext";
import type { AuthAdapter } from "../auth/types";
import { createAppRouter, type AppRouter } from "./router";
import { routeTree } from "./routeTree.gen";
import { createSession } from "./session";

type PreloadableComponent = { preload?: () => Promise<void> };
type RouteNode = {
  options?: {
    path?: string;
    component?: PreloadableComponent;
  };
  children?: unknown;
};

function childRoutes(node: RouteNode): RouteNode[] {
  const { children } = node;
  if (!children) return [];
  return Array.isArray(children)
    ? (children as RouteNode[])
    : (Object.values(children) as RouteNode[]);
}

function normalizePreloadPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, "");
  // Root `/` redirects immediately to `/welcome` once authenticated.
  return trimmed === "" ? "/welcome" : trimmed;
}

function findRouteBranch(
  node: RouteNode,
  targetPath: string,
  prefix = ""
): RouteNode[] | null {
  const segment = node.options?.path ?? "";
  const joined =
    segment === "" || segment === "/"
      ? prefix || "/"
      : `${prefix === "/" ? "" : prefix}/${segment.replace(/^\/+/, "")}`;
  const current = joined.replace(/\/+$/, "") || "/";

  for (const child of childRoutes(node)) {
    const match = findRouteBranch(child, targetPath, current);
    if (match) return [node, ...match];
  }
  return current === targetPath ? [node] : null;
}

function schedulePreload(task: () => void): () => void {
  if (typeof requestAnimationFrame !== "function") {
    const timer = setTimeout(task, 0);
    return () => clearTimeout(timer);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => {
    timer = setTimeout(task, 0);
  });
  return () => {
    cancelAnimationFrame(frame);
    if (timer !== undefined) clearTimeout(timer);
  };
}
function invokePreload(route: RouteNode): Promise<void> {
  try {
    return Promise.resolve(route.options?.component?.preload?.());
  } catch (error: unknown) {
    return Promise.reject(
      error instanceof Error ? error : new Error(String(error))
    );
  }
}

// Preload split component chunks directly from routeTree while auth initializes,
// without allocating a QueryClient/Router or running beforeLoad/loaders.
function preloadRouteComponents(pathname: string): void {
  const branch = findRouteBranch(
    routeTree as RouteNode,
    normalizePreloadPath(pathname)
  );
  if (!branch) return;
  void Promise.all(branch.map(invokePreload)).catch((error: unknown) => {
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
      let active = true;
      let ready = false;
      // Yield past initial paint so HydrateFallback FCP and Firebase's
      // accounts:lookup dispatch are not delayed by eager chunk evaluation.
      const cancelPreload = schedulePreload(() => {
        if (!active || ready) return;
        preloadRouteComponents(activeHistory!.location.pathname);
      });
      const unsubscribe = auth.onAuthStateChanged(() => {
        if (active && ready) update();
      });
      void auth.waitForAuth().then(
        () => {
          if (!active) return;
          ready = true;
          cancelPreload();
          update();
        },
        (error: unknown) => {
          if (!active) return;
          cancelPreload();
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
        cancelPreload();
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
