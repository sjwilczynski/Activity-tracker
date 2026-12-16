import { lightFormat } from "date-fns";
import { describe, expect, it } from "vitest";
import type { ActivityRecordWithId, Category } from "../data";
import {
  computeSuggestedNextDate,
  computeWelcomeMetrics,
} from "./welcome-metrics";

describe("computeWelcomeMetrics", () => {
  it("keeps the newest 6 same-day entries when more than 6 share the latest date", () => {
    const sameDay = new Date(2026, 4, 10);
    const records: ActivityRecordWithId[] = Array.from(
      { length: 7 },
      (_, index) => ({
        id: `-Okey-${index + 1}`,
        date: sameDay,
        name: `Activity ${index + 1}`,
        categoryId: "cat-1",
        active: true,
      })
    );

    const { recentActivities, lastActivity, stats } = computeWelcomeMetrics(
      records,
      [],
      sameDay
    );

    expect(recentActivities.map((entry) => entry.id)).toEqual([
      "-Okey-7",
      "-Okey-6",
      "-Okey-5",
      "-Okey-4",
      "-Okey-3",
      "-Okey-2",
    ]);
    expect(lastActivity?.id).toBe("-Okey-7");
    expect(stats.last?.id).toBe("-Okey-7");
    expect(stats.total).toBe(7);
    expect(stats.lastWeek).toBe(7);
  });

  it("suggests the day after the last entry when catching up and clamps at today", () => {
    const today = new Date(2026, 11, 13, 14, 0);
    expect(
      lightFormat(
        computeSuggestedNextDate(new Date(2026, 11, 8), today),
        "yyyy-MM-dd"
      )
    ).toBe("2026-12-09");
    expect(
      lightFormat(
        computeSuggestedNextDate(new Date(2026, 11, 13), today),
        "yyyy-MM-dd"
      )
    ).toBe("2026-12-13");
    expect(
      lightFormat(computeSuggestedNextDate(undefined, today), "yyyy-MM-dd")
    ).toBe("2026-12-13");
  });

  it("marks unlogged days after the last activity as catch-up gaps and includes top inactive chip", () => {
    const today = new Date(2026, 11, 13);
    const categories: Category[] = [
      {
        id: "cat-sport",
        name: "Sport",
        active: true,
        description: "",
        activityNames: ["Siłka", "Personalny", "Badminton", "Bieganie"],
      },
      {
        id: "cat-rest",
        name: "Rest",
        active: false,
        description: "",
        activityNames: ["Nic"],
      },
    ];
    const records: ActivityRecordWithId[] = [
      {
        id: "1",
        date: new Date(2026, 11, 11),
        name: "Siłka",
        categoryId: "cat-sport",
        active: true,
      },
      {
        id: "2",
        date: new Date(2026, 11, 10),
        name: "Nic",
        categoryId: "cat-rest",
        active: false,
      },
      {
        id: "3",
        date: new Date(2026, 11, 9),
        name: "Personalny",
        categoryId: "cat-sport",
        active: true,
      },
      {
        id: "4",
        date: new Date(2026, 11, 8),
        name: "Nic",
        categoryId: "cat-rest",
        active: false,
      },
      {
        id: "5",
        date: new Date(2026, 11, 7),
        name: "Badminton",
        categoryId: "cat-sport",
        active: true,
      },
      {
        id: "6",
        date: new Date(2026, 11, 6),
        name: "Siłka",
        categoryId: "cat-sport",
        active: true,
      },
    ];

    const metrics = computeWelcomeMetrics(records, categories, today);

    expect(metrics.daysSinceLastLog).toBe(2);
    expect(lightFormat(metrics.suggestedNextDate, "yyyy-MM-dd")).toBe(
      "2026-12-12"
    );
    expect(metrics.frequentActivities.map((f) => f.name)).toEqual([
      "Siłka",
      "Personalny",
      "Badminton",
      "Nic",
    ]);
    const gapDates = metrics.rolling14Days
      .filter((d) => d.isCatchUpGap)
      .map((d) => d.dateStr);
    expect(gapDates).toEqual(["2026-12-12", "2026-12-13"]);
  });

  it("counts weekly streaks beyond 52 weeks without capping at the heatmap window", () => {
    const today = new Date(2026, 11, 13);
    const records: ActivityRecordWithId[] = Array.from(
      { length: 60 },
      (_, weekOffset) => ({
        id: `wk-${weekOffset}`,
        date: new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - weekOffset * 7
        ),
        name: "Siłka",
        categoryId: "cat-sport",
        active: true,
      })
    );

    const metrics = computeWelcomeMetrics(records, [], today);
    expect(metrics.stats.streakWeeks).toBe(60);
    expect(metrics.heatmapBuckets).toHaveLength(52);
  });
});
