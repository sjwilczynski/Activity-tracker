import { format } from "date-fns";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/utils/cn";
import { levelStyle } from "./heatmap-colors";
import { HeatmapLegend } from "./HeatmapLegend";
import { getMonthLabels, type WeeklyBucket } from "./weekly-heatmap-data";

function buildSummary(buckets: WeeklyBucket[]): string {
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  if (total === 0) {
    return `Weekly activity heatmap. No active activities in the last ${buckets.length} weeks.`;
  }
  const busiest = buckets.reduce((max, bucket) =>
    bucket.count > max.count ? bucket : max
  );
  return `Weekly activity heatmap of the last ${buckets.length} weeks. ${total} active activities total. Busiest week of ${format(
    busiest.weekStart,
    "MMM d, yyyy"
  )} with ${busiest.count} activities.`;
}

function formatRange(bucket: WeeklyBucket): string {
  return `${format(bucket.weekStart, "MMM d")} – ${format(
    bucket.weekEnd,
    "MMM d, yyyy"
  )}`;
}

export function WeeklyHeatmap({ buckets }: { buckets: WeeklyBucket[] }) {
  const labels = getMonthLabels(buckets);
  const summaryId = useId();
  const [selectedIndex, setSelectedIndex] = useState(
    Math.max(0, buckets.length - 1)
  );
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const lastIndex = Math.max(0, buckets.length - 1);
  const clampedIndex = Math.min(selectedIndex, lastIndex);
  const activeBucket =
    buckets[hoveredIndex ?? clampedIndex] ?? buckets[clampedIndex];

  const selectCell = (index: number) => {
    setSelectedIndex(index);
    setHoveredIndex(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      if (hoveredIndex !== null) {
        event.preventDefault();
        setHoveredIndex(null);
      }
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const targets: Record<string, number> = {
      ArrowLeft: clampedIndex - 1,
      ArrowRight: clampedIndex + 1,
      Home: 0,
      End: lastIndex,
    };
    const next = targets[event.key];
    if (next === undefined) return;

    event.preventDefault();
    const bounded = Math.max(0, Math.min(lastIndex, next));
    selectCell(bounded);
    gridRef.current
      ?.querySelectorAll<HTMLButtonElement>("button")
      [bounded]?.focus();
  };

  return (
    <div className="space-y-3 pb-1">
      <p id={summaryId} className="sr-only">
        {buildSummary(buckets)}
      </p>
      {/*
        On mobile/tablet viewports, all 52 weeks stay visible as a compact
        wrapping strip (with per-cell month markers). On xl+ viewports (where
        the sidebar leaves ample width), the 52 cells fill one crisp row.
        Roving tabindex keeps keyboard traversal to a single Tab stop.
      */}
      <div
        ref={gridRef}
        className="flex flex-wrap gap-x-1 gap-y-1.5 xl:grid xl:grid-cols-[repeat(52,minmax(0,1fr))] xl:gap-x-[3px] xl:gap-y-0"
        role="group"
        aria-label={`Weekly activity heatmap, last ${buckets.length} weeks`}
        aria-describedby={summaryId}
        onPointerLeave={() => setHoveredIndex(null)}
        onKeyDown={handleKeyDown}
      >
        {buckets.map((bucket, index) => {
          const selected = index === clampedIndex;
          const label = `Week of ${format(bucket.weekStart, "MMM d, yyyy")}: ${bucket.count} ${bucket.count === 1 ? "activity" : "activities"}`;
          return (
            <div key={bucket.weekStart.getTime()} className="relative pt-4">
              {labels[index] && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 text-[11px] leading-none text-muted-foreground whitespace-nowrap"
                >
                  {labels[index]}
                </span>
              )}
              <button
                type="button"
                tabIndex={selected ? 0 : -1}
                aria-label={label}
                aria-pressed={selected}
                onPointerEnter={() => setHoveredIndex(index)}
                onClick={() => selectCell(index)}
                onFocus={() => selectCell(index)}
                className={cn(
                  "block size-[16px] xl:w-full xl:h-4 rounded-[3px]",
                  "outline-hidden transition-transform focus-visible:ring-2 focus-visible:ring-ring",
                  "focus-visible:ring-offset-1 focus-visible:ring-offset-background hover:scale-110",
                  selected &&
                    "ring-2 ring-ring ring-offset-1 ring-offset-card scale-105"
                )}
                style={levelStyle(bucket.level)}
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {activeBucket ? (
          <p className="tabular-nums">
            <span className="font-semibold text-foreground">
              {formatRange(activeBucket)}:
            </span>{" "}
            {activeBucket.count} active{" "}
            {activeBucket.count === 1 ? "entry" : "entries"}
          </p>
        ) : (
          <span />
        )}
        <HeatmapLegend />
      </div>
    </div>
  );
}
