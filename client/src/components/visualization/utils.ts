import type { ActivitySummaries, CategoryOption } from "../../data";
import { CHART_PALETTE } from "../../utils/colors";
import { darken, lighten } from "./color";

// Extended palette anchored on shared semantic chart hues for grouped categories
const ACTIVE_PALETTE = [...CHART_PALETTE, "#e84393", "#00b894", "#6c5ce7"];

export const activeBaseColor = "#2ecc40";
export const inactiveBaseColor = "#ff4136";

export type CategoryColorInfo = {
  activityToCategory: Map<string, string>;
  inactiveCategories: Set<string>;
  categoryActivities: Map<string, string[]>;
  categoryNames: string[];
  categoryBaseColor: Map<string, string>;
};

/** Shared logic: map activities to categories and assign base colors */
export function buildCategoryColorInfo(
  allSummaries: ActivitySummaries,
  categoryOptions: CategoryOption[]
): CategoryColorInfo {
  const activityToCategory = new Map<string, string>();
  const inactiveCategories = new Set<string>();
  for (const opt of categoryOptions) {
    activityToCategory.set(opt.name, opt.categoryName);
    if (!opt.active) inactiveCategories.add(opt.categoryName);
  }

  const categoryActivities = new Map<string, string[]>();
  for (const activityName of Object.keys(allSummaries)) {
    const category = activityToCategory.get(activityName) ?? "other";
    if (!categoryActivities.has(category)) {
      categoryActivities.set(category, []);
    }
    categoryActivities.get(category)!.push(activityName);
  }

  // Sort: active alphabetically, then inactive alphabetically, then "other"
  const categoryNames = [...categoryActivities.keys()].sort((a, b) => {
    if (a === "other") return 1;
    if (b === "other") return -1;
    const aInactive = inactiveCategories.has(a);
    const bInactive = inactiveCategories.has(b);
    if (aInactive !== bInactive) return aInactive ? 1 : -1;
    return a.localeCompare(b);
  });

  let activeIdx = 0;
  const categoryBaseColor = new Map<string, string>();
  for (const cat of categoryNames) {
    if (cat === "other") {
      categoryBaseColor.set(cat, "#94a3b8");
    } else if (inactiveCategories.has(cat)) {
      categoryBaseColor.set(cat, inactiveBaseColor);
    } else {
      categoryBaseColor.set(
        cat,
        ACTIVE_PALETTE[activeIdx % ACTIVE_PALETTE.length]
      );
      activeIdx++;
    }
  }

  return {
    activityToCategory,
    inactiveCategories,
    categoryActivities,
    categoryNames,
    categoryBaseColor,
  };
}

/** Get the color for a specific activity within its category */
export function getActivityColor(
  activityName: string,
  info: CategoryColorInfo
): string {
  const category = info.activityToCategory.get(activityName) ?? "other";
  const base = info.categoryBaseColor.get(category)!;
  const siblings = info.categoryActivities.get(category) ?? [];
  const actIdx = siblings.indexOf(activityName);
  const step =
    siblings.length > 1 ? (actIdx / (siblings.length - 1)) * 50 - 25 : 0;
  return step > 0 ? lighten(base, step) : darken(base, -step);
}
