import {
  ActivityNameConflict,
  assignActivityName,
  reassignCategory,
  renameActivityName,
} from "../../shared/activity-names";
import { LIMITS } from "../../shared/constants";
import { database } from "../firebase/firebase";
import type { ActivityMap, CategoryMap, RenameOptions } from "../utils/types";
import { CategoryNotFoundError } from "./errors";

type StoredUser = { activity?: ActivityMap; categories?: CategoryMap };

async function transact<T>(
  path: string,
  change: (current: T) => T,
  onEmpty?: () => Error
): Promise<void> {
  let failure: { error: unknown } | undefined;
  const result = await database.ref(path).transaction((current: T | null) => {
    failure = undefined;
    // Null can be an empty local cache. Let Firebase compare with the server and retry.
    if (current === null) return null;
    try {
      return change(current);
    } catch (error) {
      // Throwing during an SDK retry can escape its promise. Abort, then rethrow below.
      failure = { error };
      return undefined;
    }
  });
  if (failure) throw failure.error;
  if (!result.committed || result.snapshot.val() === null) {
    throw (
      onEmpty?.() ??
      new ActivityNameConflict(
        "Activity data no longer exists. Refresh and try again."
      )
    );
  }
}

function addActivityName(
  categories: CategoryMap,
  categoryId: string,
  activityName: string
): CategoryMap {
  for (const [catId, cat] of Object.entries(categories)) {
    if ((cat.activityNames ?? []).includes(activityName)) {
      if (catId === categoryId) return categories;
      throw new ActivityNameConflict(
        `Activity name "${activityName}" already belongs to category "${cat.name}"`
      );
    }
  }

  const target = categories[categoryId];
  if (!target) {
    throw new CategoryNotFoundError(categoryId);
  }

  const existingNames = target.activityNames ?? [];
  if (existingNames.length >= LIMITS.MAX_ACTIVITY_NAMES_PER_CATEGORY) {
    throw new ActivityNameConflict(
      `Category cannot have more than ${LIMITS.MAX_ACTIVITY_NAMES_PER_CATEGORY} activity names`
    );
  }

  return {
    ...categories,
    [categoryId]: {
      ...target,
      activityNames: [...existingNames, activityName],
    },
  };
}

export async function addActivityNameToCategory(
  userId: string,
  categoryId: string,
  activityName: string
): Promise<void> {
  await transact<CategoryMap>(
    `/users/${userId}/categories`,
    (current) => addActivityName(current, categoryId, activityName),
    () => new CategoryNotFoundError(categoryId)
  );
}

export async function bulkRenameActivities(
  userId: string,
  oldName: string,
  newName: string,
  options: RenameOptions = {}
): Promise<number> {
  let updated = 0;
  await transact<StoredUser>(`/users/${userId}`, (current) => {
    const change = renameActivityName(
      current.activity ?? {},
      current.categories ?? {},
      oldName,
      newName,
      options
    );
    updated = change.updated;
    return {
      ...current,
      activity: change.activities,
      categories: change.categories,
    };
  });
  return updated;
}

export async function bulkAssignCategory(
  userId: string,
  activityName: string,
  categoryId: string
): Promise<void> {
  await transact<CategoryMap>(`/users/${userId}/categories`, (current) =>
    assignActivityName(current, activityName, categoryId)
  );
}

export async function bulkReassignCategory(
  userId: string,
  fromCategoryId: string,
  toCategoryId: string
): Promise<void> {
  await transact<CategoryMap>(`/users/${userId}/categories`, (current) =>
    reassignCategory(current, fromCategoryId, toCategoryId)
  );
}
