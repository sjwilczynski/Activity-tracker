import { format } from "date-fns";
import { getActivityGlyph } from "../../utils/activity-appearance";
import { cn } from "../../utils/cn";
import { getActivityColorToken } from "../../utils/colors";
import type { CatchUpDaySlot } from "./welcome-metrics";

type Props = {
  days: CatchUpDaySlot[];
  selectedDateStr: string;
  onSelectDate: (date: Date) => void;
};

export function CatchUpStrip({ days, selectedDateStr, onSelectDate }: Props) {
  return (
    <div
      className="grid grid-cols-7 gap-1.5 sm:grid-cols-14"
      role="group"
      aria-label="Past 14 days — pick a day to log"
    >
      {days.map((slot) => {
        const isSelected = slot.dateStr === selectedDateStr;
        const entryColor = slot.entry
          ? getActivityColorToken(slot.entry.name, slot.entry.active)
          : null;

        return (
          <button
            key={slot.dateStr}
            type="button"
            onClick={() => onSelectDate(slot.date)}
            aria-pressed={isSelected}
            aria-label={`${format(slot.date, "EEEE, MMM d")}${slot.entry ? `: ${slot.entry.name}` : ": not logged"}`}
            title={
              slot.entry
                ? `${format(slot.date, "EEE, MMM d")}: ${slot.entry.name}`
                : `${format(slot.date, "EEE, MMM d")} — click to select`
            }
            className={cn(
              "flex min-h-14 flex-col items-center justify-between rounded-xl border px-1 py-1.5 transition-all",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card",
              slot.entry && entryColor
                ? cn(entryColor.chipBg, entryColor.border)
                : slot.isCatchUpGap
                  ? "border-dashed border-(--color-heatmap-empty-border) bg-background/80 hover:border-primary"
                  : "border-border/80 bg-background/60 hover:border-primary",
              isSelected &&
                "ring-2 ring-ring ring-offset-2 ring-offset-card border-solid border-primary"
            )}
          >
            <span className="text-[11px] font-medium leading-none text-muted-foreground">
              {slot.weekdayShort.slice(0, 2)}
            </span>
            <span className="text-xs font-bold leading-none text-foreground tabular-nums">
              {slot.dayNum}
            </span>
            <span className="flex h-4 items-center justify-center">
              {slot.entry && entryColor ? (
                <span className={entryColor.text}>
                  {getActivityGlyph(
                    slot.entry.name,
                    slot.entry.active,
                    "size-3.5"
                  )}
                </span>
              ) : slot.isToday ? (
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-primary"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-transparent"
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
