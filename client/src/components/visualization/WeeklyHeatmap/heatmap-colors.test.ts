import { describe, expect, it } from "vitest";
import { HEATMAP_LEVELS, levelStyle } from "./heatmap-colors";

describe("levelStyle", () => {
  it("renders an empty week (level 0) as a hollow, transparent cell with a border ring", () => {
    const style = levelStyle(0);
    expect(style.backgroundColor).toBe("transparent");
    // A visible >=3:1 border outline keeps empty weeks distinct from level 1
    // without using inline boxShadow (which would override Tailwind focus rings).
    expect(style.border).toMatch(/var\(--color-heatmap-empty-border\)/);
  });

  it("fills active levels with distinct theme blue tokens (no transparency)", () => {
    const fills = ([1, 2, 3, 4] as const).map(
      (level) => levelStyle(level).backgroundColor
    );
    expect(fills).toEqual([
      "var(--color-heatmap-1)",
      "var(--color-heatmap-2)",
      "var(--color-heatmap-3)",
      "var(--color-heatmap-4)",
    ]);
  });

  it("exposes all five levels in order for the legend", () => {
    expect(HEATMAP_LEVELS).toEqual([0, 1, 2, 3, 4]);
  });
});
