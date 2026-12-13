import { queryOptions } from "@tanstack/react-query";
import { parseISO } from "date-fns";
import { apiFetch, type GetAuthToken } from "./apiClient";
import {
  activitiesApiPath,
  bootstrapApiPath,
  categoriesApiPath,
  DATA_STALE_TIME_MS,
  getActivitiesQueryId,
  getCategoriesQueryId,
  getPreferencesQueryId,
  preferencesApiPath,
} from "./react-query-config/query-constants";
import type {
  ActivityRecordWithId,
  ActivityRecordWithIdServer,
  Category,
  Intensity,
  UserPreferences,
} from "./types";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Fast path for date-only API values (yyyy-MM-dd) as LOCAL midnight so dates
// never shift across timezones, avoiding parseISO regex/parsing overhead x N.
function parseActivityDate(value: string): Date {
  const match = ISO_DATE_RE.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return parseISO(value);
}

export type RawActivityRecordWithIdServer = {
  id: string;
  date: string;
  name: string;
  description?: string;
  intensity?: Intensity;
  timeSpent?: number;
  categoryId?: string;
  active?: boolean;
};

type BootstrapResponse = {
  activities: RawActivityRecordWithIdServer[];
  categories: Category[];
  preferences: UserPreferences;
};

export type BootstrapData = {
  activities: ActivityRecordWithId[];
  categories: Category[];
  preferences: UserPreferences;
};

export function enrichActivities(
  activities: RawActivityRecordWithIdServer[],
  categories: Category[]
): ActivityRecordWithId[] {
  const nameToCategory = new Map<
    string,
    { categoryId: string; active: boolean }
  >();
  for (const category of categories) {
    for (const name of category.activityNames ?? []) {
      nameToCategory.set(name, {
        categoryId: category.id,
        active: category.active,
      });
    }
  }
  return activities.map((activity) => {
    const mapping = nameToCategory.get(activity.name);
    return {
      ...activity,
      date: parseActivityDate(activity.date),
      categoryId: mapping?.categoryId ?? activity.categoryId ?? "",
      active: mapping?.active ?? activity.active ?? true,
    };
  });
}

export const fetchBootstrap = async (
  getAuthToken: GetAuthToken,
  signal?: AbortSignal
): Promise<BootstrapData> => {
  const response = await apiFetch(getAuthToken, bootstrapApiPath, { signal });
  const payload = (await response.json()) as BootstrapResponse;
  const categories = payload.categories ?? [];
  return {
    activities: enrichActivities(payload.activities ?? [], categories),
    categories,
    preferences: { ...DEFAULT_PREFERENCES, ...payload.preferences },
  };
};

export const fetchActivities = async (
  getAuthToken: GetAuthToken,
  signal?: AbortSignal
): Promise<ActivityRecordWithId[]> => {
  const response = await apiFetch(getAuthToken, activitiesApiPath, { signal });

  const activityRecordsResponse =
    (await response.json()) as ActivityRecordWithIdServer[];

  return activityRecordsResponse.map((activityRecord) => ({
    ...activityRecord,
    date: parseActivityDate(activityRecord.date),
  }));
};

export const fetchCategories = async (
  getAuthToken: GetAuthToken,
  signal?: AbortSignal
): Promise<Category[]> => {
  const response = await apiFetch(getAuthToken, categoriesApiPath, { signal });

  return (await response.json()) as Category[];
};

export const activitiesQueryOptions = (getAuthToken: GetAuthToken) =>
  queryOptions({
    queryKey: [...getActivitiesQueryId],
    queryFn: ({ signal }) => fetchActivities(getAuthToken, signal),
    staleTime: DATA_STALE_TIME_MS,
  });

export const categoriesQueryOptions = (getAuthToken: GetAuthToken) =>
  queryOptions({
    queryKey: [...getCategoriesQueryId],
    queryFn: ({ signal }) => fetchCategories(getAuthToken, signal),
    staleTime: DATA_STALE_TIME_MS,
  });

const DEFAULT_PREFERENCES: UserPreferences = {
  groupByCategory: true,
  funAnimations: true,
  isLightTheme: true,
};

export const fetchPreferences = async (
  getAuthToken: GetAuthToken,
  signal?: AbortSignal
): Promise<UserPreferences> => {
  const response = await apiFetch(getAuthToken, preferencesApiPath, {
    allowNotOk: true,
    signal,
  });

  if (response.status === 404) {
    return DEFAULT_PREFERENCES;
  }
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

  return (await response.json()) as UserPreferences;
};

export const preferencesQueryOptions = (getAuthToken: GetAuthToken) =>
  queryOptions({
    queryKey: [...getPreferencesQueryId],
    queryFn: ({ signal }) => fetchPreferences(getAuthToken, signal),
    staleTime: Infinity,
  });
