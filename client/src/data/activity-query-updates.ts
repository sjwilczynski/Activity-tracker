import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type {
  ActivityRecord,
  StoredActivityWithId,
} from "../../../shared/types";
import { enrichActivities } from "./queryOptions";
import {
  DATA_STALE_TIME_MS,
  getActivitiesQueryId,
  getCategoriesQueryId,
} from "./react-query-config/query-constants";
import type { ActivityRecordWithId, Category } from "./types";

type Refresh = (keys: readonly QueryKey[]) => Promise<void>;

const activityQueries = [getActivitiesQueryId] as const;

function isQueryStale(
  queryClient: QueryClient,
  queryKey: readonly unknown[]
): boolean {
  const query = queryClient.getQueryCache().find({ queryKey });
  if (!query) return true;
  if (query.state.isInvalidated) return true;
  return query.getObserversCount() > 0
    ? query.isStale()
    : query.isStaleByTime(DATA_STALE_TIME_MS);
}

function isCreatedRecord(value: unknown): value is StoredActivityWithId {
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof record.date === "string" &&
    typeof record.name === "string"
  );
}

export async function readCreatedActivities(
  response: Response
): Promise<StoredActivityWithId[] | undefined> {
  const parsed: unknown = await response.json().catch(() => undefined);
  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    !parsed.every(isCreatedRecord)
  ) {
    return undefined;
  }
  return parsed;
}

function getFreshCategories(queryClient: QueryClient): Category[] | undefined {
  const state = queryClient.getQueryState<Category[]>(getCategoriesQueryId);
  if (
    !state?.data ||
    state.fetchStatus !== "idle" ||
    isQueryStale(queryClient, getCategoriesQueryId)
  ) {
    return undefined;
  }
  return state.data;
}

export type ActivitiesBaseline = {
  data: ActivityRecordWithId[] | undefined;
  updatedAt: number | undefined;
};

export function readActivitiesBaseline(
  queryClient: QueryClient
): ActivitiesBaseline {
  const state =
    queryClient.getQueryState<ActivityRecordWithId[]>(getActivitiesQueryId);
  return { data: state?.data, updatedAt: state?.dataUpdatedAt };
}

async function patchActivitiesQuery(
  queryClient: QueryClient,
  baseline: ActivitiesBaseline,
  refresh: Refresh,
  update: (
    current: ActivityRecordWithId[]
  ) => ActivityRecordWithId[] | undefined
): Promise<void> {
  const state =
    queryClient.getQueryState<ActivityRecordWithId[]>(getActivitiesQueryId);
  if (!state) return;
  if (state.data === undefined) {
    if (state.fetchStatus === "fetching") await refresh(activityQueries);
    return;
  }
  if (
    state.fetchStatus !== "idle" ||
    state.dataUpdatedAt !== baseline.updatedAt ||
    state.data !== baseline.data ||
    isQueryStale(queryClient, getActivitiesQueryId)
  ) {
    await refresh(activityQueries);
    return;
  }
  const next = update(state.data);
  if (!next) {
    await refresh(activityQueries);
    return;
  }
  queryClient.setQueryData(
    getActivitiesQueryId,
    next,
    baseline.updatedAt ? { updatedAt: baseline.updatedAt } : undefined
  );
}

export async function applyAddedActivities(
  queryClient: QueryClient,
  result: unknown,
  expectedCount: number,
  baseline: ActivitiesBaseline,
  refresh: Refresh
): Promise<void> {
  const categories = getFreshCategories(queryClient);
  await patchActivitiesQuery(queryClient, baseline, refresh, (current) => {
    if (
      !categories ||
      !Array.isArray(result) ||
      result.length !== expectedCount ||
      !result.every(isCreatedRecord)
    ) {
      return undefined;
    }
    const added = enrichActivities(result, categories);
    const addedIds = new Set(added.map((entry) => entry.id));
    return [...added, ...current.filter((entry) => !addedIds.has(entry.id))];
  });
}

export async function applyEditedActivity(
  queryClient: QueryClient,
  id: string,
  record: ActivityRecord,
  baseline: ActivitiesBaseline,
  refresh: Refresh
): Promise<void> {
  const categories = getFreshCategories(queryClient);
  await patchActivitiesQuery(queryClient, baseline, refresh, (current) => {
    if (!categories || !current.some((entry) => entry.id === id)) {
      return undefined;
    }
    const [updated] = enrichActivities([{ id, ...record }], categories);
    return current.map((entry) => (entry.id === id ? updated : entry));
  });
}

export async function applyDeletedActivity(
  queryClient: QueryClient,
  id: string,
  baseline: ActivitiesBaseline,
  refresh: Refresh
): Promise<void> {
  await patchActivitiesQuery(queryClient, baseline, refresh, (current) =>
    current.some((entry) => entry.id === id)
      ? current.filter((entry) => entry.id !== id)
      : current
  );
}
