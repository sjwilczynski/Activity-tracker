import {
  addDays,
  differenceInCalendarDays,
  format,
  isAfter,
  isSameDay,
  lightFormat,
  startOfDay,
  subDays,
} from "date-fns";
import {
  buildWeeklyHeatmap,
  type WeeklyBucket,
} from "../components/visualization/WeeklyHeatmap/weekly-heatmap-data";
import type { ActivityRecordWithId, Category } from "../data";

export type FrequentActivity = {
  name: string;
  categoryId: string;
  categoryName: string;
  active: boolean;
  count: number;
  lastDate: Date;
};

export type CatchUpDaySlot = {
  date: Date;
  dateStr: string;
  dayNum: string;
  weekdayShort: string;
  entry: ActivityRecordWithId | undefined;
  isToday: boolean;
  isCatchUpGap: boolean;
};

export type WelcomeStats = {
  total: number;
  lastWeek: number;
  lastMonth: number;
  streakWeeks: number;
  last: ActivityRecordWithId | undefined;
};

export type WelcomeMetrics = {
  stats: WelcomeStats;
  recentActivities: ActivityRecordWithId[];
  lastActivity: ActivityRecordWithId | undefined;
  frequentActivities: FrequentActivity[];
  rolling14Days: CatchUpDaySlot[];
  latestByDay: ReadonlyMap<number, ActivityRecordWithId>;
  heatmapBuckets: WeeklyBucket[];
  daysSinceLastLog: number | null;
  suggestedNextDate: Date;
};

const RECENT_LIMIT = 6;
const DAY_MS = 86_400_000;
/** 1970-01-05 (UTC day 4) was a Monday, so `(day - 4) / 7` aligns with ISO Monday weeks. */
const MONDAY_EPOCH_DAY = 4;

/** DST-free integer calendar day number in local time. */
export function toLocalDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

function toMondayWeekIndex(dayNumber: number): number {
  return Math.floor((dayNumber - MONDAY_EPOCH_DAY) / 7);
}

function isMoreRecent(
  candidate: ActivityRecordWithId,
  existing: ActivityRecordWithId
): boolean {
  const diff = candidate.date.getTime() - existing.date.getTime();
  return diff !== 0 ? diff > 0 : candidate.id > existing.id;
}

/** Next logical catch-up date: day after the latest logged activity, capped at today. */
export function computeSuggestedNextDate(
  latestActivityDate: Date | undefined,
  now: Date = new Date()
): Date {
  const today = startOfDay(now);
  if (!latestActivityDate) return today;
  const candidate = startOfDay(addDays(latestActivityDate, 1));
  return isAfter(candidate, today) ? today : candidate;
}

export function formatRelativeDay(date: Date, now: Date = new Date()): string {
  const diff = differenceInCalendarDays(startOfDay(now), startOfDay(date));
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff > 1 && diff < 14) return `${diff}d ago`;
  return format(date, "MMM d");
}

export function computeWelcomeMetrics(
  allData: ActivityRecordWithId[],
  categories: Category[] = [],
  now: Date = new Date()
): WelcomeMetrics {
  const today = startOfDay(now);
  const todayDayNum = toLocalDayNumber(today);
  const sevenDaysAgoMs = subDays(now, 7).getTime();
  const thirtyDaysAgoMs = subDays(now, 30).getTime();

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  let lastWeek = 0;
  let lastMonth = 0;
  let lastActive: ActivityRecordWithId | undefined;
  const recent: ActivityRecordWithId[] = [];
  const freqMap = new Map<string, FrequentActivity>();
  const latestByDay = new Map<number, ActivityRecordWithId>();
  const activeWeekIndices = new Set<number>();

  for (let i = 0; i < allData.length; i++) {
    const entry = allData[i];
    const ms = entry.date.getTime();
    const dayNum = toLocalDayNumber(entry.date);

    const prevForDay = latestByDay.get(dayNum);
    if (!prevForDay || isMoreRecent(entry, prevForDay)) {
      latestByDay.set(dayNum, entry);
    }

    if (entry.active) {
      if (ms >= sevenDaysAgoMs) lastWeek++;
      if (ms >= thirtyDaysAgoMs) lastMonth++;
      if (!lastActive || isMoreRecent(entry, lastActive)) {
        lastActive = entry;
      }
      if (dayNum <= todayDayNum) {
        activeWeekIndices.add(toMondayWeekIndex(dayNum));
      }
    }

    if (
      recent.length < RECENT_LIMIT ||
      isMoreRecent(entry, recent[recent.length - 1])
    ) {
      let insertAt = recent.length;
      while (insertAt > 0 && isMoreRecent(entry, recent[insertAt - 1])) {
        insertAt--;
      }
      recent.splice(insertAt, 0, entry);
      if (recent.length > RECENT_LIMIT) recent.pop();
    }

    const existingFreq = freqMap.get(entry.name);
    if (existingFreq) {
      existingFreq.count++;
      if (ms > existingFreq.lastDate.getTime()) {
        existingFreq.lastDate = entry.date;
      }
    } else {
      freqMap.set(entry.name, {
        name: entry.name,
        categoryId: entry.categoryId,
        categoryName: categoryNameById.get(entry.categoryId) ?? "",
        active: entry.active,
        count: 1,
        lastDate: entry.date,
      });
    }
  }

  // Fallback to active category names so brand-new users with 0 logs still get quick-start chips.
  if (freqMap.size === 0) {
    for (const cat of categories) {
      if (!cat.active) continue;
      for (const name of cat.activityNames) {
        freqMap.set(name, {
          name,
          categoryId: cat.id,
          categoryName: cat.name,
          active: true,
          count: 0,
          lastDate: today,
        });
      }
    }
  }

  const activeTop = [...freqMap.values()]
    .filter((item) => item.active)
    .sort((a, b) =>
      b.count !== a.count
        ? b.count - a.count
        : b.lastDate.getTime() - a.lastDate.getTime()
    );
  const topInactive = [...freqMap.values()]
    .filter((item) => !item.active && item.count > 0)
    .sort((a, b) => b.count - a.count)[0];

  const frequentActivities = topInactive
    ? [...activeTop.slice(0, 3), topInactive]
    : activeTop.slice(0, 4);

  // Uncapped active weekly streak across full history (allows current week to be in progress).
  let weekCursor = toMondayWeekIndex(todayDayNum);
  if (!activeWeekIndices.has(weekCursor)) weekCursor--;
  let streakWeeks = 0;
  while (activeWeekIndices.has(weekCursor)) {
    streakWeeks++;
    weekCursor--;
  }

  const heatmapBuckets = buildWeeklyHeatmap(allData, {
    endDate: today,
    weeks: 52,
  });

  const lastActivity = recent[0];
  const lastActivityDayNum = lastActivity
    ? toLocalDayNumber(lastActivity.date)
    : null;
  const daysSinceLastLog =
    lastActivityDayNum !== null
      ? Math.max(0, todayDayNum - lastActivityDayNum)
      : null;
  const suggestedNextDate = computeSuggestedNextDate(lastActivity?.date, today);

  const rolling14Days: CatchUpDaySlot[] = Array.from({ length: 14 }, (_, i) => {
    const date = subDays(today, 13 - i);
    const dayNum = todayDayNum - (13 - i);
    const newestForDay = latestByDay.get(dayNum);
    const isCatchUpGap =
      !newestForDay &&
      lastActivityDayNum !== null &&
      dayNum > lastActivityDayNum;

    return {
      date,
      dateStr: lightFormat(date, "yyyy-MM-dd"),
      dayNum: format(date, "d"),
      weekdayShort: format(date, "EEE"),
      entry: newestForDay,
      isToday: isSameDay(date, today),
      isCatchUpGap,
    };
  });

  return {
    stats: {
      total: allData.length,
      lastWeek,
      lastMonth,
      streakWeeks,
      last: lastActive,
    },
    recentActivities: recent,
    lastActivity,
    frequentActivities,
    rolling14Days,
    latestByDay,
    heatmapBuckets,
    daysSinceLastLog,
    suggestedNextDate,
  };
}
