import { describe, expect, it } from "vitest";
import type { ActivityRecordWithId } from "../data";
import { computeDashboardMetrics } from "./Welcome";

describe("computeDashboardMetrics", () => {
  it("keeps the newest same-day entries when more than 5 share the latest date", () => {
    const sameDay = new Date(2026, 4, 10);
    const records: ActivityRecordWithId[] = Array.from(
      { length: 6 },
      (_, index) => ({
        id: `-Okey-${index + 1}`,
        date: sameDay,
        name: `Activity ${index + 1}`,
        categoryId: "cat-1",
        active: true,
      })
    );

    const { recentActivities, lastActivity, stats } = computeDashboardMetrics(
      records,
      sameDay
    );

    expect(recentActivities.map((entry) => entry.id)).toEqual([
      "-Okey-6",
      "-Okey-5",
      "-Okey-4",
      "-Okey-3",
      "-Okey-2",
    ]);
    expect(lastActivity?.id).toBe("-Okey-6");
    expect(stats?.last?.id).toBe("-Okey-6");
    expect(stats?.total).toBe(6);
    expect(stats?.lastWeek).toBe(6);
  });
});
