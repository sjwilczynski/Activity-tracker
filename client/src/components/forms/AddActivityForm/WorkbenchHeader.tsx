import { format } from "date-fns";
import { Check, ChevronLeft, ChevronRight, SkipForward } from "lucide-react";
import type { ActivityRecordWithId } from "../../../data";
import { SEMANTIC_TONES } from "../../../utils/activity-appearance";
import { cn } from "../../../utils/cn";
import { Button } from "../../ui/button";

type Props = {
  hasHistory: boolean;
  selectedDate: Date;
  isTodaySelected: boolean;
  daysSinceLastLog: number | null;
  existingOnSelectedDay: ActivityRecordWithId | undefined;
  onPrevDay: () => void;
  onSkipDay: () => void;
  onJumpToday: () => void;
};

export function WorkbenchHeader({
  hasHistory,
  selectedDate,
  isTodaySelected,
  daysSinceLastLog,
  existingOnSelectedDay,
  onPrevDay,
  onSkipDay,
  onJumpToday,
}: Props) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="log-activity-heading"
            className="text-base font-semibold text-foreground"
          >
            {hasHistory
              ? `Logging for ${format(selectedDate, "EEEE, MMM d")}`
              : "Log your first activity"}
          </h2>
          {daysSinceLastLog !== null && daysSinceLastLog >= 2 && (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                SEMANTIC_TONES.amber.badgeClassName
              )}
            >
              {daysSinceLastLog} days to catch up
            </span>
          )}
          {daysSinceLastLog === 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                SEMANTIC_TONES.emerald.badgeClassName
              )}
            >
              <Check className="size-3" aria-hidden="true" />
              Caught up
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {existingOnSelectedDay
            ? `Already logged: ${existingOnSelectedDay.name}. Pick an open day or skip forward.`
            : hasHistory
              ? "Starts on the day after your last entry and advances after each log."
              : "Pick an activity below to start tracking your history."}
        </p>
      </div>

      {hasHistory && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrevDay}
            aria-label="Previous day"
            className="min-h-9 px-2.5 text-xs"
          >
            <ChevronLeft className="size-3.5" aria-hidden="true" />
            Prev
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isTodaySelected}
            onClick={onSkipDay}
            className="min-h-9 px-3 text-xs"
          >
            <SkipForward className="size-3.5" aria-hidden="true" />
            Skip day
          </Button>
          {!isTodaySelected && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onJumpToday}
              className="min-h-9 px-2.5 text-xs text-primary"
            >
              Today
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
