import { format } from "date-fns";
import type { KeyboardEvent, Ref } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/utils/cn";
import { levelStyle } from "./heatmap-colors";
import type { WeeklyBucket } from "./weekly-heatmap-data";

type HeatmapCellProps = {
  bucket: WeeklyBucket;
  tabIndex?: number;
  selected?: boolean;
  onSelect?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  buttonRef?: Ref<HTMLButtonElement>;
};

function activityLabel(count: number): string {
  return `${count} ${count === 1 ? "activity" : "activities"}`;
}

export function HeatmapCell({
  bucket,
  tabIndex = 0,
  selected = false,
  onSelect,
  onKeyDown,
  buttonRef,
}: HeatmapCellProps) {
  const weekOf = format(bucket.weekStart, "MMM d, yyyy");
  const range = `${format(bucket.weekStart, "MMM d")} – ${format(
    bucket.weekEnd,
    "MMM d, yyyy"
  )}`;
  const label = `Week of ${weekOf}: ${activityLabel(bucket.count)}`;

  return (
    <Tooltip>
      <TooltipTrigger
        ref={buttonRef}
        type="button"
        tabIndex={tabIndex}
        aria-label={label}
        aria-pressed={selected}
        data-level={bucket.level}
        onClick={onSelect}
        onMouseEnter={onSelect}
        onFocus={onSelect}
        onKeyDown={onKeyDown}
        className={cn(
          "block size-[16px] xl:w-full xl:h-4 rounded-[3px]",
          "outline-hidden transition-transform focus-visible:ring-2 focus-visible:ring-ring",
          "focus-visible:ring-offset-1 focus-visible:ring-offset-background hover:scale-110",
          selected &&
            "ring-2 ring-ring ring-offset-1 ring-offset-card scale-105"
        )}
        style={levelStyle(bucket.level)}
      />
      <TooltipContent>
        <span className="font-medium">{range}</span>
        <span className="block tabular-nums">
          {activityLabel(bucket.count)}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
