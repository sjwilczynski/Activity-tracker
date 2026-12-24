import { format } from "date-fns";
import {
  memo,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { formatActivityCount, HeatmapCell } from "./HeatmapCell";
import { HeatmapLegend } from "./HeatmapLegend";
import { getMonthLabels, type WeeklyBucket } from "./weekly-heatmap-data";

type WeeklyHeatmapProps = {
  buckets: WeeklyBucket[];
  monthLabels?: (string | null)[];
  showFooter?: boolean;
};

type ReadoutAnchor = {
  index: number;
  left: number;
  top: number;
  containerWidth: number;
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

const HeatmapCells = memo(function HeatmapCells({
  buckets,
  labels,
  selectedIndex,
}: {
  buckets: WeeklyBucket[];
  labels: (string | null)[];
  selectedIndex: number;
}) {
  return (
    <>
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
            tabIndex={index === selectedIndex ? 0 : -1}
            selected={index === selectedIndex}
          />
        </div>
      ))}
    </>
  );
});

function readCellFromTarget(
  target: EventTarget | null,
  container: HTMLDivElement | null
): ReadoutAnchor | null {
  if (!(target instanceof Element) || !container) return null;
  const button = target.closest<HTMLButtonElement>("[data-week-index]");
  if (!button || !container.contains(button)) return null;
  const index = Number(button.dataset.weekIndex);
  if (!Number.isInteger(index)) return null;
  const buttonRect = button.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  return {
    index,
    left: buttonRect.left - containerRect.left + buttonRect.width / 2,
    top: buttonRect.top - containerRect.top,
    containerWidth: containerRect.width,
  };
}

function computeReadoutStyle(anchor: ReadoutAnchor) {
  // Clear the 16px (pt-4) month-label row above each heatmap cell.
  const top = anchor.top - 20;
  if (anchor.left < 96) {
    return { left: 0, top, transform: "translateY(-100%)" };
  }
  if (anchor.containerWidth - anchor.left < 96) {
    return { right: 0, top, transform: "translateY(-100%)" };
  }
  return { left: anchor.left, top, transform: "translate(-50%, -100%)" };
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
  const [activeAnchor, setActiveAnchor] = useState<ReadoutAnchor | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const clampedIndex = Math.min(selectedIndex, Math.max(0, buckets.length - 1));
  const activeBucket = buckets[activeAnchor?.index ?? clampedIndex];
  const floatingBucket =
    activeAnchor !== null ? buckets[activeAnchor.index] : undefined;

  const focusCell = (index: number) => {
    const bounded = Math.max(0, Math.min(buckets.length - 1, index));
    setSelectedIndex(bounded);
    const button = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-week-index="${bounded}"]`
    );
    button?.focus();
    if (button) {
      setActiveAnchor(readCellFromTarget(button, containerRef.current));
    }
  };

  const handlePointerOver = (event: PointerEvent<HTMLDivElement>) => {
    const anchor = readCellFromTarget(event.target, containerRef.current);
    if (!anchor) return;
    setActiveAnchor((prev) => (prev?.index === anchor.index ? prev : anchor));
  };

  const handleSelectTarget = (target: EventTarget | null) => {
    const anchor = readCellFromTarget(target, containerRef.current);
    if (!anchor) return;
    setSelectedIndex(anchor.index);
    setActiveAnchor(anchor);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setActiveAnchor(null);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      if (activeAnchor !== null) {
        event.preventDefault();
        setActiveAnchor(null);
      }
      return;
    }

    const anchor = readCellFromTarget(event.target, containerRef.current);
    const currentIndex = anchor?.index ?? clampedIndex;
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
    <div ref={containerRef} className="relative space-y-3 pb-1">
      <p id={summaryId} className="sr-only">
        {buildSummary(buckets)}
      </p>

      {floatingBucket && activeAnchor && (
        <div
          role="tooltip"
          style={computeReadoutStyle(activeAnchor)}
          className="pointer-events-none absolute z-30 w-max max-w-full rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow-md"
        >
          <span className="font-medium">{formatRange(floatingBucket)}</span>
          <span className="block tabular-nums">
            {formatActivityCount(floatingBucket.count)}
          </span>
        </div>
      )}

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
        onPointerLeave={() => setActiveAnchor(null)}
        onClick={(e: MouseEvent<HTMLDivElement>) =>
          handleSelectTarget(e.target)
        }
        onFocus={(e: FocusEvent<HTMLDivElement>) =>
          handleSelectTarget(e.target)
        }
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
      >
        <HeatmapCells
          buckets={buckets}
          labels={labels}
          selectedIndex={clampedIndex}
        />
      </div>

      {showFooter && (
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
      )}
    </div>
  );
}
