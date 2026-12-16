import type { CSSProperties } from "react";
import type { HeatmapLevel } from "./weekly-heatmap-data";

/** Inline style for a single heatmap cell at a given level. */
export type LevelStyle = Pick<CSSProperties, "backgroundColor" | "border">;

/**
 * Explicit 5-step blue-theme ramp driven by CSS variables so light and dark
 * modes each hit WCAG contrast targets while staying faithful to the app theme.
 *
 * Empty weeks (level 0) render as a HOLLOW cell — transparent fill with a
 * >=3:1 border ring (`border`, never inline `boxShadow`, so Tailwind's
 * `focus-visible:ring-*` stays visible on empty cells).
 */
const LEVEL_STYLES: Record<HeatmapLevel, LevelStyle> = {
  0: {
    backgroundColor: "transparent",
    border: "1.5px solid var(--color-heatmap-empty-border)",
  },
  1: { backgroundColor: "var(--color-heatmap-1)" },
  2: { backgroundColor: "var(--color-heatmap-2)" },
  3: { backgroundColor: "var(--color-heatmap-3)" },
  4: { backgroundColor: "var(--color-heatmap-4)" },
};

export function levelStyle(level: HeatmapLevel): LevelStyle {
  return LEVEL_STYLES[level];
}

export const HEATMAP_LEVELS: HeatmapLevel[] = [0, 1, 2, 3, 4];
