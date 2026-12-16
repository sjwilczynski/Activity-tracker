import { describe, expect, it } from "vitest";
import { LIMITS } from "../../../../shared/constants";
import {
  categoryOptionSchema,
  descriptionSchema,
  timeSpentSchema,
  toActivityRecordServer,
} from "./schemas";

describe("activity form schemas", () => {
  it("allows uncategorized activity names with empty categoryId while rejecting blank names", () => {
    expect(
      categoryOptionSchema.safeParse({
        name: "Hiking",
        categoryName: "",
        categoryId: "",
        active: true,
      }).success
    ).toBe(true);

    const missingName = categoryOptionSchema.safeParse({
      name: "",
      categoryName: "",
      categoryId: "",
      active: false,
    });
    expect(missingName.success).toBe(false);
  });

  it("validates timeSpent against shared bounds including decimals and rejects invalid values", () => {
    expect(timeSpentSchema.safeParse("").success).toBe(true);
    expect(timeSpentSchema.safeParse("0").success).toBe(true);
    expect(timeSpentSchema.safeParse("45.5").success).toBe(true);
    expect(
      timeSpentSchema.safeParse(String(LIMITS.MAX_TIME_SPENT)).success
    ).toBe(true);

    expect(timeSpentSchema.safeParse("-1").success).toBe(false);
    expect(
      timeSpentSchema.safeParse(String(LIMITS.MAX_TIME_SPENT + 1)).success
    ).toBe(false);
    expect(timeSpentSchema.safeParse("Infinity").success).toBe(false);
    expect(timeSpentSchema.safeParse("abc").success).toBe(false);
  });

  it("enforces shared DESCRIPTION_MAX on notes", () => {
    expect(
      descriptionSchema.safeParse("a".repeat(LIMITS.DESCRIPTION_MAX)).success
    ).toBe(true);
    expect(
      descriptionSchema.safeParse("a".repeat(LIMITS.DESCRIPTION_MAX + 1))
        .success
    ).toBe(false);
  });

  it("maps form values to server payloads while omitting blank optional fields", () => {
    expect(
      toActivityRecordServer({
        date: new Date(2026, 4, 10),
        category: {
          name: "Running",
          categoryName: "Cardio",
          categoryId: "cat-1",
          active: true,
        },
        intensity: "",
        timeSpent: "   ",
        description: "   ",
      })
    ).toEqual({
      date: "2026-05-10",
      name: "Running",
      categoryId: "cat-1",
    });

    expect(
      toActivityRecordServer({
        date: new Date(2026, 4, 10),
        category: {
          name: "Running",
          categoryName: "Cardio",
          categoryId: "cat-1",
          active: true,
        },
        intensity: "high",
        timeSpent: "0",
        description: "  Track session  ",
      })
    ).toEqual({
      date: "2026-05-10",
      name: "Running",
      categoryId: "cat-1",
      intensity: "high",
      timeSpent: 0,
      description: "Track session",
    });
  });
});
