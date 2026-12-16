import { format } from "date-fns";
import { useId, useRef, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HeatmapCell } from "./HeatmapCell";
import { HeatmapLegend } from "./HeatmapLegend";
import { getMonthLabels, type WeeklyBucket } from "./weekly-heatmap-data";

type WeeklyHeatmapProps = {
  buckets: WeeklyBucket[];
  monthLabels?: (string | null)[];
  showFooter?: boolean;
};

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

export function WeeklyHeatmap({
  buckets,
  monthLabels,
  showFooter = false,
}: WeeklyHeatmapProps) {
  const labels = monthLabels ?? getMonthLabels(buckets);
  const summaryId = useId();
  const [selectedIndex, setSelectedIndex] = useState(
    Math.max(0, buckets.length - 1)
  );
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const clampedIndex = Math.min(selectedIndex, Math.max(0, buckets.length - 1));
  const selectedBucket = buckets[clampedIndex];

  const focusCell = (index: number) => {
    const bounded = Math.max(0, Math.min(buckets.length - 1, index));
    setSelectedIndex(bounded);
    cellRefs.current[bounded]?.focus();
  };

  return (
    <TooltipProvider>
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
          className="flex flex-wrap gap-x-1 gap-y-1.5 xl:grid xl:grid-cols-[repeat(52,minmax(0,1fr))] xl:gap-x-[3px] xl:gap-y-0"
          role="group"
          aria-label={`Weekly activity heatmap, last ${buckets.length} weeks`}
          aria-describedby={summaryId}
        >
          {buckets.map((bucket, index) => (
            <div key={bucket.weekStart.getTime()} className="relative pt-4">
              {labels[index] && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 text-[11px] leading-none text-muted-foreground whitespace-nowrap"
                >
                  {labels[index]}
                </span>
              )}
              <HeatmapCell
                bucket={bucket}
                tabIndex={index === clampedIndex ? 0 : -1}
                selected={index === clampedIndex}
                onSelect={() => setSelectedIndex(index)}
                buttonRef={(el) => {
                  cellRefs.current[index] = el;
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    focusCell(index - 1);
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    focusCell(index + 1);
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    focusCell(0);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    focusCell(buckets.length - 1);
                  }
                }}
              />
            </div>
          ))}
        </div>

        {showFooter && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            {selectedBucket ? (
              <p className="tabular-nums">
                <span className="font-semibold text-foreground">
                  {format(selectedBucket.weekStart, "MMM d")} –{" "}
                  {format(selectedBucket.weekEnd, "MMM d, yyyy")}:
                </span>{" "}
                {selectedBucket.count} active{" "}
                {selectedBucket.count === 1 ? "entry" : "entries"}
              </p>
            ) : (
              <span />
            )}
            <HeatmapLegend />
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
