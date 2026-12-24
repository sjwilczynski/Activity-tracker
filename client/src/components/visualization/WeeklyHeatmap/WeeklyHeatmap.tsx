import { format } from "date-fns";
import {
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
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

function formatRange(bucket: WeeklyBucket): string {
  return `${format(bucket.weekStart, "MMM d")} – ${format(
    bucket.weekEnd,
    "MMM d, yyyy"
  )}`;
}

function readCellIndex(
  target: EventTarget | null,
  grid: HTMLDivElement | null
): number | null {
  if (!(target instanceof Element) || !grid) return null;
  const button = target.closest<HTMLButtonElement>("[data-week-index]");
  if (!button || !grid.contains(button)) return null;
  const index = Number(button.dataset.weekIndex);
  return Number.isInteger(index) ? index : null;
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
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const clampedIndex = Math.min(selectedIndex, Math.max(0, buckets.length - 1));
  const activeBucket = buckets[hoveredIndex ?? clampedIndex];

  const focusCell = (index: number) => {
    const bounded = Math.max(0, Math.min(buckets.length - 1, index));
    setSelectedIndex(bounded);
    setHoveredIndex(null);
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-week-index="${bounded}"]`)
      ?.focus();
  };

  const handlePointerOver = (event: PointerEvent<HTMLDivElement>) => {
    const index = readCellIndex(event.target, gridRef.current);
    if (index !== null) setHoveredIndex(index);
  };

  const handleSelectTarget = (target: EventTarget | null) => {
    const index = readCellIndex(target, gridRef.current);
    if (index === null) return;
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

    const currentIndex =
      readCellIndex(event.target, gridRef.current) ?? clampedIndex;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusCell(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusCell(currentIndex + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusCell(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusCell(buckets.length - 1);
    }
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
        onPointerOver={handlePointerOver}
        onPointerLeave={() => setHoveredIndex(null)}
        onClick={(e: MouseEvent<HTMLDivElement>) =>
          handleSelectTarget(e.target)
        }
        onFocus={(e: FocusEvent<HTMLDivElement>) =>
          handleSelectTarget(e.target)
        }
        onKeyDown={handleKeyDown}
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
              index={index}
              tabIndex={index === clampedIndex ? 0 : -1}
              selected={index === clampedIndex}
            />
          </div>
        ))}
      </div>

      {showFooter && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          {activeBucket ? (
            <p className="tabular-nums" data-testid="heatmap-readout">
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
      )}
    </div>
  );
}
