import { format } from "date-fns";
import type { FrequentActivity } from "../../../pages/welcome-metrics";
import {
  getActivityColorToken,
  getActivityGlyph,
} from "../../../utils/activity-appearance";
import { cn } from "../../../utils/cn";

type Props = {
  items: FrequentActivity[];
  selectedDate: Date;
  selectedName: string;
  showDetails: boolean;
  disabled: boolean;
  onSelect: (item: FrequentActivity) => void;
};

export function FrequentActivityChips({
  items,
  selectedDate,
  selectedName,
  showDetails,
  disabled,
  onSelect,
}: Props) {
  if (items.length === 0) return null;

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        {showDetails
          ? "Pick a frequent activity to pre-fill"
          : `One-tap log for ${format(selectedDate, "EEE, MMM d")}`}
      </p>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => {
          const token = getActivityColorToken(item.name, item.active);
          const isPicked = showDetails && selectedName === item.name;
          return (
            <button
              key={item.name}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(item)}
              className={cn(
                "inline-flex min-h-11 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all disabled:opacity-50",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isPicked
                  ? cn(
                      token.chipBg,
                      token.text,
                      "ring-2 ring-current border-current"
                    )
                  : cn(
                      item.active
                        ? "bg-background text-foreground"
                        : "bg-background/70 text-muted-foreground",
                      token.border,
                      "hover:bg-secondary/40"
                    )
              )}
            >
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-lg",
                  token.chipBg,
                  token.text
                )}
              >
                {getActivityGlyph(item.name, item.active, "size-4")}
              </span>
              <span>{item.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
