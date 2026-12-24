import { describe, expect, it } from "vitest";
import { getActivityMonogram } from "./activity-appearance";
import {
  getActivityChartColor,
  getActivityColorToken,
  getCategoryColorToken,
} from "./colors";

describe("getActivityColorToken", () => {
  it("returns one shared muted token for inactive activities regardless of name", () => {
    const a = getActivityColorToken("Nic", false);
    const b = getActivityColorToken("Reading", false);
    expect(a).toEqual(b);
    expect(a).not.toEqual(getActivityColorToken("Nic", true));
  });

  it("hashes active names deterministically independent of case and surrounding spaces", () => {
    const first = getActivityColorToken("Siłka");
    const second = getActivityColorToken("  siłka  ");
    expect(first).toEqual(second);
    expect(first).not.toEqual(getActivityColorToken("Siłka", false));
    expect(getActivityChartColor("Siłka")).toBe(first.chartHex);
    expect(getCategoryColorToken("Sports", false)).toEqual(
      getActivityColorToken("Other", false)
    );
  });
});

describe("getActivityMonogram", () => {
  it("returns the first two trimmed characters or '?' for blank names", () => {
    expect(getActivityMonogram("Badminton")).toBe("Ba");
    expect(getActivityMonogram("  Siłka  ")).toBe("Si");
    expect(getActivityMonogram("   ")).toBe("?");
  });
});
