import { endOfDay } from "date-fns";
import { CHART_PALETTE } from "../utils/colors";
import type { ActivityRecordWithId } from "./types";

export type ComparisonPeriod = {
  id: string;
  type: "month" | "year";
  year: number;
  month?: number;
  color: string;
};

export type ComparisonSeries = {
  id: string;
  name: string;
  color: string;
  partial: boolean;
  upcoming: boolean;
  buckets: readonly string[];
  points: { bucket: string; count: number }[];
};

export const PERIOD_COLORS: readonly string[] = CHART_PALETTE;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const MONTH_LABELS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function getAvailableYears(
  activities: ActivityRecordWithId[]
): number[] {
  const years = new Set(activities.map((a) => a.date.getFullYear()));
  return [...years].sort((a, b) => b - a);
}

function getWeekOfMonth(date: Date): number {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  return Math.ceil((date.getDate() + firstDay) / 7);
}

function getMonthCounts(
  activities: ActivityRecordWithId[],
  year: number,
  month: number
): number[] {
  const weeks = [0, 0, 0, 0, 0];
  for (const a of activities) {
    if (a.date.getFullYear() === year && a.date.getMonth() === month) {
      const week = getWeekOfMonth(a.date);
      weeks[Math.min(week, 5) - 1]++;
    }
  }
  return weeks;
}

function getYearCounts(
  activities: ActivityRecordWithId[],
  year: number
): number[] {
  const months = Array.from({ length: 12 }, () => 0);
  for (const a of activities) {
    if (a.date.getFullYear() === year) {
      months[a.date.getMonth()]++;
    }
  }
  return months;
}

export function getPeriodLabel(period: ComparisonPeriod): string {
  if (period.type === "month" && period.month !== undefined) {
    return `${MONTH_NAMES[period.month]} ${period.year}`;
  }
  return `${period.year}`;
}

export function getMostPopularActivity(
  activities: ActivityRecordWithId[],
  period: ComparisonPeriod
): string {
  const counts: Record<string, number> = {};
  for (const a of activities) {
    const matchesYear = a.date.getFullYear() === period.year;
    const matchesMonth =
      period.type === "year" || a.date.getMonth() === period.month;
    if (matchesYear && matchesMonth) {
      counts[a.name] = (counts[a.name] || 0) + 1;
    }
  }
  const entries = Object.entries(counts);
  if (entries.length === 0) return "None";
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

export function getPeriodActivities(
  activities: ActivityRecordWithId[],
  period: ComparisonPeriod
): ActivityRecordWithId[] {
  return activities.filter((a) => {
    const matchesYear = a.date.getFullYear() === period.year;
    const matchesMonth =
      period.type === "year" || a.date.getMonth() === period.month;
    return matchesYear && matchesMonth;
  });
}

function parsePeriodId(id: string): ComparisonPeriod | null {
  if (!/^(?:month-\d{4}-(?:[0-9]|1[01])|year-\d{4})$/.test(id)) return null;
  const parts = id.split("-");
  const type = parts[0] as "month" | "year";
  if (type !== "month" && type !== "year") return null;
  const year = Number(parts[1]);
  if (isNaN(year)) return null;
  if (type === "month") {
    const month = Number(parts[2]);
    if (isNaN(month) || month < 0 || month > 11) return null;
    return { id, type, year, month, color: "" };
  }
  return { id, type, year, color: "" };
}

export function periodsFromParams(param: string | null): ComparisonPeriod[] {
  if (!param) return [];
  const seen = new Set<string>();
  return param
    .split(",")
    .map(parsePeriodId)
    .filter((p): p is ComparisonPeriod => p !== null)
    .filter((period) => {
      if (seen.has(period.id)) return false;
      seen.add(period.id);
      return true;
    })
    .slice(0, 7)
    .map((p, i) => ({ ...p, color: PERIOD_COLORS[i % PERIOD_COLORS.length] }));
}

export function periodsToParam(periods: ComparisonPeriod[]): string {
  return periods.map((p) => p.id).join(",");
}

export function getActiveComparisonRecords(
  records: ActivityRecordWithId[],
  asOf: Date = new Date()
): ActivityRecordWithId[] {
  const cutoff = endOfDay(asOf);
  return records.filter((record) => record.active && record.date <= cutoff);
}

export function getComparisonSeries(
  records: ActivityRecordWithId[],
  periods: ComparisonPeriod[],
  asOf: Date = new Date()
): ComparisonSeries[] {
  const cutoff = endOfDay(asOf);
  const active = getActiveComparisonRecords(records, asOf);
  return periods.map((period) => {
    const monthly = period.type === "month" && period.month !== undefined;
    const start = new Date(period.year, monthly ? period.month! : 0, 1);
    const end = new Date(period.year, monthly ? period.month! + 1 : 12, 1);
    const upcoming = start > cutoff;
    const partial = !upcoming && end > cutoff;
    const buckets = monthly
      ? ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"]
      : MONTH_LABELS_SHORT;
    const counts = monthly
      ? getMonthCounts(active, period.year, period.month!)
      : getYearCounts(active, period.year);
    const limit = upcoming
      ? 0
      : !partial
        ? counts.length
        : monthly
          ? Math.min(5, Math.ceil((asOf.getDate() + start.getDay()) / 7))
          : asOf.getMonth() + 1;
    return {
      id: period.id,
      name: `${getPeriodLabel(period)}${partial ? " (partial)" : upcoming ? " (not started)" : ""}`,
      color: period.color,
      partial,
      upcoming,
      buckets,
      points: counts
        .slice(0, limit)
        .map((count, index) => ({ bucket: buckets[index], count })),
    };
  });
}

export function getComparisonBuckets(series: ComparisonSeries[]): string[] {
  return [...new Set(series.flatMap((entry) => entry.buckets))];
}
