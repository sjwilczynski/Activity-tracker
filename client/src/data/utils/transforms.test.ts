import { describe, expect, it } from "vitest";
import type { ActivityRecordWithId } from "../types";
import { sortDescendingByDate } from "./transforms";

function makeRecord(id: string, isoDate: string): ActivityRecordWithId {
  return {
    id,
    date: new Date(isoDate),
    name: "Running",
    categoryId: "cat-1",
    active: true,
  };
}

describe("sortDescendingByDate", () => {
  it("returns records ordered newest-first without mutating the input array", () => {
    const oldest = makeRecord("1", "2025-01-01T00:00:00.000Z");
    const newest = makeRecord("3", "2025-03-01T00:00:00.000Z");
    const middle = makeRecord("2", "2025-02-01T00:00:00.000Z");
    const original = [oldest, newest, middle];

    const sorted = sortDescendingByDate(original);

    expect(sorted.map((r) => r.id)).toEqual(["3", "2", "1"]);
    expect(original.map((r) => r.id)).toEqual(["1", "3", "2"]);
    expect(sorted).not.toBe(original);
  });
});
