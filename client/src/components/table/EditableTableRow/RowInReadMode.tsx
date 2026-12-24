import { format } from "date-fns";
import { Trash2 } from "lucide-react";
import type { ActivityRecordWithId } from "../../../data";
import { useDeleteActivity } from "../../../data/mutations";
import { useFeedbackToast } from "../../../hooks/useFeedbackToast";
import { getActivityGlyph } from "../../../utils/activity-appearance";
import { cn } from "../../../utils/cn";
import { getActivityColorToken } from "../../../utils/colors";
import { CategoryBadge } from "../../CategoryBadge";
import { IntensityBadge } from "../../IntensityBadge";
import { Button } from "../../ui/button";
import { EditActivityButton } from "./EditActivityDialog";
import { MobileActivityCard } from "./MobileActivityCard";

type Props = {
  record: ActivityRecordWithId;
  categoryName?: string;
  isMobile?: boolean;
};

export const RowInReadMode = ({
  record,
  categoryName = "",
  isMobile = false,
}: Props) => {
  const mutation = useDeleteActivity();
  const { isPending: isDeleting, isError, isSuccess } = mutation;
  const token = getActivityColorToken(record.name, record.active);

  useFeedbackToast(
    { isSuccess, isError },
    {
      successMessage: "Successfully deleted the activity",
      errorMessage: "Failed to delete the activity",
    }
  );

  const deleteActivity = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isDeleting) mutation.mutate(record.id);
  };

  if (isMobile) {
    return (
      <MobileActivityCard
        record={record}
        categoryName={categoryName}
        isDeleting={isDeleting}
        onDelete={deleteActivity}
      />
    );
  }

  return (
    <div
      data-testid="activity-row"
      className={cn(
        "flex items-center gap-4 px-4 py-3 rounded-lg transition-all duration-500 hover:bg-secondary dark:hover:bg-[#253550]/50 group",
        isDeleting
          ? "opacity-0 scale-95 pointer-events-none"
          : !record.active && "bg-muted/35"
      )}
    >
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

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium capitalize text-sm">{record.name}</p>
          <CategoryBadge name={categoryName} active={record.active} />
        </div>
        {record.description && (
          <p className="text-xs text-muted-foreground line-clamp-1">
            {record.description}
          </p>
        )}
      </div>

      <span className="text-sm text-muted-foreground shrink-0">
        {format(record.date, "MMM d, yyyy")}
      </span>

      <span className="text-sm text-muted-foreground w-16 text-right hidden lg:block">
        {record.timeSpent !== undefined ? `${record.timeSpent} min` : ""}
      </span>

      <div className="w-20 hidden sm:flex justify-center">
        {record.intensity && <IntensityBadge intensity={record.intensity} />}
      </div>

      <div className="flex gap-1 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 [&_button]:size-8 [&_svg]:size-3.5!">
        <EditActivityButton record={record} disabled={isDeleting} />
        <Button
          variant="ghost"
          size="icon"
          className="hover:bg-destructive/10! dark:hover:bg-red-500/15! hover:scale-110 active:scale-95 transition-all duration-150"
          onClick={deleteActivity}
          disabled={isDeleting}
        >
          <Trash2 className="text-destructive dark:text-red-400" />
          <span className="sr-only">Delete</span>
        </Button>
      </div>
    </div>
  );
};
