import {
  notifyManager,
  queryOptions,
  type QueryClient,
} from "@tanstack/react-query";
import type { GetAuthToken } from "../data/apiClient";
import {
  fetchActivities,
  fetchBootstrap,
  fetchCategories,
  fetchPreferences,
  type BootstrapData,
} from "../data/queryOptions";
import {
  DATA_STALE_TIME_MS,
  getActivitiesQueryId,
  getCategoriesQueryId,
  getPreferencesQueryId,
} from "../data/react-query-config/query-constants";

function createSharedQueries(
  getAuthToken: GetAuthToken,
  queryClient: QueryClient
) {
  let pending: {
    promise: Promise<BootstrapData>;
    controller: AbortController;
    waiters: number;
  } | null = null;
  let bootstrapped = false;

  const hasAnyCachedData = () =>
    queryClient.getQueryData(getActivitiesQueryId) !== undefined ||
    queryClient.getQueryData(getCategoriesQueryId) !== undefined ||
    queryClient.getQueryData(getPreferencesQueryId) !== undefined;

  const shouldUseBootstrap = () =>
    pending !== null || (!bootstrapped && !hasAnyCachedData());

  const loadBootstrap = (signal?: AbortSignal): Promise<BootstrapData> => {
    if (!pending) {
      const controller = new AbortController();
      const active = {
        promise: null as unknown as Promise<BootstrapData>,
        controller,
        waiters: 0,
      };
      active.promise = fetchBootstrap(getAuthToken, controller.signal).then(
        (data) => {
          if (pending === active) pending = null;
          bootstrapped = true;
          notifyManager.batch(() => {
            if (queryClient.getQueryData(getActivitiesQueryId) === undefined) {
              queryClient.setQueryData(getActivitiesQueryId, data.activities);
            }
            if (queryClient.getQueryData(getCategoriesQueryId) === undefined) {
              queryClient.setQueryData(getCategoriesQueryId, data.categories);
            }
            if (queryClient.getQueryData(getPreferencesQueryId) === undefined) {
              queryClient.setQueryData(getPreferencesQueryId, data.preferences);
            }
          });
          return data;
        },
        (error: unknown) => {
          if (pending === active) pending = null;
          if (!controller.signal.aborted) {
            bootstrapped = true;
          }
          throw error;
        }
      );
      pending = active;
    }

    const active = pending;
    active.waiters += 1;

    return new Promise<BootstrapData>((resolve, reject) => {
      const onAbort = () => {
        active.waiters -= 1;
        if (active.waiters <= 0) {
          if (pending === active) pending = null;
          active.controller.abort();
        }
        reject(new DOMException("Aborted", "AbortError"));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort, { once: true });
      active.promise.then(
        (data) => {
          signal?.removeEventListener("abort", onAbort);
          resolve(data);
        },
        (error: unknown) => {
          signal?.removeEventListener("abort", onAbort);
          reject(error);
        }
      );
    });
  };

  return {
    activitiesQuery: queryOptions({
      queryKey: [...getActivitiesQueryId],
      queryFn: ({ signal }) =>
        shouldUseBootstrap()
          ? loadBootstrap(signal).then((data) => data.activities)
          : fetchActivities(getAuthToken, signal),
      staleTime: DATA_STALE_TIME_MS,
    }),
    categoriesQuery: queryOptions({
      queryKey: [...getCategoriesQueryId],
      queryFn: ({ signal }) =>
        shouldUseBootstrap()
          ? loadBootstrap(signal).then((data) => data.categories)
          : fetchCategories(getAuthToken, signal),
      staleTime: DATA_STALE_TIME_MS,
    }),
    preferencesQuery: queryOptions({
      queryKey: [...getPreferencesQueryId],
      queryFn: ({ signal }) =>
        shouldUseBootstrap()
          ? loadBootstrap(signal).then((data) => data.preferences)
          : fetchPreferences(getAuthToken, signal),
      staleTime: Infinity,
    }),
  };
}

type SharedQueries = ReturnType<typeof createSharedQueries>;
const sharedQueries = new WeakMap<
  QueryClient,
  WeakMap<GetAuthToken, SharedQueries>
>();

// Router recomputes synchronous context on search navigation, even without loaderDeps.
// Scoping by both queryClient and token supplier keeps options referentially stable
// within one authenticated runtime while isolating fresh test QueryClients.
export function authenticatedQueries(
  getAuthToken: GetAuthToken,
  queryClient: QueryClient
): SharedQueries {
  let byToken = sharedQueries.get(queryClient);
  if (!byToken) {
    byToken = new WeakMap();
    sharedQueries.set(queryClient, byToken);
  }
  let queries = byToken.get(getAuthToken);
  if (!queries) {
    queries = createSharedQueries(getAuthToken, queryClient);
    byToken.set(getAuthToken, queries);
  }
  return queries;
}
