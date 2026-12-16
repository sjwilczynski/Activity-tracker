import { HEATMAP_LEVELS, levelStyle } from "./heatmap-colors";
import type { HeatmapLevel } from "./weekly-heatmap-data";

const LEVEL_RANGES: Record<HeatmapLevel, string> = {
  0: "0",
  1: "1–2",
  2: "3–4",
  3: "5–6",
  4: "7+",
};

export function HeatmapLegend() {
  return (
    <div
      className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
      aria-label="Heatmap scale in active activities per week"
    >
      <span>Less</span>
      <div className="flex items-center gap-2">
        {HEATMAP_LEVELS.map((level) => (
          <span key={level} className="inline-flex items-center gap-1">
            <span
              data-level={level}
              aria-hidden="true"
              className="size-[12px] rounded-[3px]"
              style={levelStyle(level)}
            />
            <span className="tabular-nums">{LEVEL_RANGES[level]}</span>
          </span>
        ))}
      </div>
      <span>More</span>
    </div>
  );
}
