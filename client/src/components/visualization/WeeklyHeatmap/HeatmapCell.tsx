import { format } from "date-fns";
import { cn } from "@/utils/cn";
import { levelStyle } from "./heatmap-colors";
import type { WeeklyBucket } from "./weekly-heatmap-data";

type HeatmapCellProps = {
  bucket: WeeklyBucket;
  index: number;
  tabIndex?: number;
  selected?: boolean;
};

export function formatActivityCount(count: number): string {
  return `${count} ${count === 1 ? "activity" : "activities"}`;
}

export function HeatmapCell({
  bucket,
  index,
  tabIndex = 0,
  selected = false,
}: HeatmapCellProps) {
  const weekOf = format(bucket.weekStart, "MMM d, yyyy");
  const label = `Week of ${weekOf}: ${formatActivityCount(bucket.count)}`;

  return (
    <button
      type="button"
      data-week-index={index}
      tabIndex={tabIndex}
      aria-label={label}
      aria-pressed={selected}
      data-level={bucket.level}
      className={cn(
        "block size-[16px] xl:w-full xl:h-4 rounded-[3px]",
        "outline-hidden transition-transform focus-visible:ring-2 focus-visible:ring-ring",
        "focus-visible:ring-offset-1 focus-visible:ring-offset-background hover:scale-110",
        selected && "ring-2 ring-ring ring-offset-1 ring-offset-card scale-105"
      )}
      style={levelStyle(bucket.level)}
    />
  );
}
