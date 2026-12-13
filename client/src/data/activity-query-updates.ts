import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type {
  ActivityRecord,
  StoredActivityWithId,
} from "../../../shared/types";
import { validateActivityRecord } from "../../../shared/validators";
import { enrichActivities } from "./queryOptions";
import {
  getActivitiesQueryId,
  getCategoriesQueryId,
} from "./react-query-config/query-constants";
import type { ActivityRecordWithId, Category } from "./types";

type Refresh = (keys: readonly QueryKey[]) => Promise<void>;

const activityQueries = [getActivitiesQueryId] as const;

type ActivitiesSyncState = {
  epoch: number;
  lastPatchedRef: ActivityRecordWithId[] | undefined;
};

const activitiesSync = new WeakMap<QueryClient, ActivitiesSyncState>();

function getSyncState(queryClient: QueryClient): ActivitiesSyncState {
  let state = activitiesSync.get(queryClient);
  if (!state) {
    state = { epoch: 0, lastPatchedRef: undefined };
    activitiesSync.set(queryClient, state);
  }
  return state;
}

export function noteActivitiesInvalidation(queryClient: QueryClient): void {
  const state = getSyncState(queryClient);
  state.epoch += 1;
  state.lastPatchedRef = undefined;
}

export type ActivitiesWriteSnapshot = {
  epoch: number;
  dataRef: ActivityRecordWithId[] | undefined;
  entryRef?: ActivityRecordWithId;
};

export function captureActivitiesSnapshot(
  queryClient: QueryClient,
  targetId?: string
): ActivitiesWriteSnapshot {
  const state = getSyncState(queryClient);
  const dataRef =
    queryClient.getQueryData<ActivityRecordWithId[]>(getActivitiesQueryId);
  return {
    epoch: state.epoch,
    dataRef,
    entryRef:
      targetId !== undefined
        ? dataRef?.find((entry) => entry.id === targetId)
        : undefined,
  };
}

type ActivitiesQueryStatus =
  | { kind: "absent" }
  | { kind: "must-refresh" }
  | { kind: "ready"; activities: ActivityRecordWithId[] };

function parseCreatedActivity(
  value: unknown
): StoredActivityWithId | undefined {
  if (value === null || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || record.id.length === 0) return undefined;
  const validated = validateActivityRecord(record);
  if (!validated.valid || !validated.data) return undefined;
  return { id: record.id, ...validated.data };
}

export async function readCreatedActivities(
  response: Response
): Promise<StoredActivityWithId[] | undefined> {
  const text = await response.text();
  if (!text) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return undefined;

  const created: StoredActivityWithId[] = [];
  for (const item of parsed) {
    const validated = parseCreatedActivity(item);
    if (!validated) return undefined;
    created.push(validated);
  }
  return created;
}

function inspectActivitiesQuery(
  queryClient: QueryClient,
  snapshot: ActivitiesWriteSnapshot
): ActivitiesQueryStatus {
  if (queryClient.isFetching({ queryKey: getActivitiesQueryId }) > 0) {
    return { kind: "must-refresh" };
  }
  const current =
    queryClient.getQueryData<ActivityRecordWithId[]>(getActivitiesQueryId);
  if (current === undefined) {
    return { kind: "absent" };
  }
  const queryState = queryClient.getQueryState(getActivitiesQueryId);
  const sync = getSyncState(queryClient);
  if (
    queryState?.isInvalidated ||
    sync.epoch !== snapshot.epoch ||
    (current !== snapshot.dataRef && current !== sync.lastPatchedRef)
  ) {
    return { kind: "must-refresh" };
  }
  return { kind: "ready", activities: current };
}

function getFreshCategories(queryClient: QueryClient): Category[] | undefined {
  const categories = queryClient.getQueryData<Category[]>(getCategoriesQueryId);
  if (categories === undefined) return undefined;
  const state = queryClient.getQueryState(getCategoriesQueryId);
  if (
    state?.isInvalidated ||
    queryClient.isFetching({ queryKey: getCategoriesQueryId }) > 0
  ) {
    return undefined;
  }
  return categories;
}

function writeActivitiesPatch(
  queryClient: QueryClient,
  updater: (current: ActivityRecordWithId[]) => ActivityRecordWithId[]
): void {
  const sync = getSyncState(queryClient);
  queryClient.setQueryData<ActivityRecordWithId[]>(
    getActivitiesQueryId,
    (current) => {
      if (current === undefined) return undefined;
      const next = updater(current);
      sync.lastPatchedRef = next;
      return next;
    }
  );
}

export async function applyAddedActivities(
  queryClient: QueryClient,
  result: unknown,
  expectedCount: number,
  snapshot: ActivitiesWriteSnapshot,
  refresh: Refresh
): Promise<void> {
  const status = inspectActivitiesQuery(queryClient, snapshot);
  if (status.kind === "absent") return;
  if (status.kind === "must-refresh") {
    await refresh(activityQueries);
    return;
  }

  const categories = getFreshCategories(queryClient);
  if (
    !categories ||
    !Array.isArray(result) ||
    result.length !== expectedCount
  ) {
    await refresh(activityQueries);
    return;
  }

  const created = result as StoredActivityWithId[];
  const added = enrichActivities(created, categories);
  const addedIds = new Set(added.map((entry) => entry.id));
  writeActivitiesPatch(queryClient, (current) => [
    ...added,
    ...current.filter((entry) => !addedIds.has(entry.id)),
  ]);
}

export async function applyEditedActivity(
  queryClient: QueryClient,
  id: string,
  record: ActivityRecord,
  snapshot: ActivitiesWriteSnapshot,
  refresh: Refresh
): Promise<void> {
  const status = inspectActivitiesQuery(queryClient, snapshot);
  if (status.kind === "absent") return;
  if (status.kind === "must-refresh") {
    await refresh(activityQueries);
    return;
  }

  const categories = getFreshCategories(queryClient);
  const currentEntry = status.activities.find((entry) => entry.id === id);
  if (!categories || !currentEntry || currentEntry !== snapshot.entryRef) {
    await refresh(activityQueries);
    return;
  }

  const [updated] = enrichActivities([{ id, ...record }], categories);
  writeActivitiesPatch(queryClient, (current) =>
    current.map((entry) => (entry.id === id ? updated : entry))
  );
}

export async function applyDeletedActivity(
  queryClient: QueryClient,
  id: string,
  snapshot: ActivitiesWriteSnapshot,
  refresh: Refresh
): Promise<void> {
  const status = inspectActivitiesQuery(queryClient, snapshot);
  if (status.kind === "absent") return;
  if (status.kind === "must-refresh") {
    await refresh(activityQueries);
    return;
  }

  writeActivitiesPatch(queryClient, (current) =>
    current.some((entry) => entry.id === id)
      ? current.filter((entry) => entry.id !== id)
      : current
  );
}
