import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import type { ActivityRecordWithId } from "../../../data";
import { getActivityGlyph } from "../../../utils/activity-appearance";
import { cn } from "../../../utils/cn";
import { getActivityColorToken } from "../../../utils/colors";
import { CategoryBadge } from "../../CategoryBadge";
import { IntensityBadge } from "../../IntensityBadge";
import { Button } from "../../ui/button";
import { EditActivityButton } from "./EditActivityDialog";

type Props = {
  record: ActivityRecordWithId;
  categoryName?: string;
  isDeleting: boolean;
  onDelete: (e: React.MouseEvent) => void;
};

export const MobileActivityCard = ({
  record,
  categoryName = "",
  isDeleting,
  onDelete,
}: Props) => {
  const token = getActivityColorToken(record.name, record.active);

  return (
    <div
      className={cn(
        "rounded-lg border p-4 space-y-3 transition-all duration-500",
        isDeleting
          ? "opacity-0 scale-95 pointer-events-none"
          : !record.active && "bg-muted/35"
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3 flex-1">
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg border",
              token.chipBg,
              token.text,
              token.border
            )}
          >
            {getActivityGlyph(record.name, record.active)}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold capitalize">{record.name}</p>
              <CategoryBadge name={categoryName} active={record.active} />
              {record.intensity && (
                <IntensityBadge intensity={record.intensity} />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {format(record.date, "MMM d, yyyy")}
              {record.timeSpent !== undefined
                ? ` • ${record.timeSpent} min`
                : ""}
            </p>
            {record.description && (
              <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                {record.description}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-1">
          <EditActivityButton record={record} disabled={isDeleting} />
          <Button
            variant="ghost"
            size="icon"
            className="hover:bg-destructive/10! dark:hover:bg-red-500/15! hover:scale-110 active:scale-95 transition-all duration-150"
            onClick={onDelete}
            disabled={isDeleting}
          >
            <Trash2 className="size-4 text-destructive dark:text-red-400" />
            <span className="sr-only">Delete</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
