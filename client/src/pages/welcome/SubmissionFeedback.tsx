import { format } from "date-fns";
import { Check, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import { SEMANTIC_TONES } from "../../utils/activity-appearance";
import { cn } from "../../utils/cn";
import type { LoggedSummary } from "./useLogActivitySubmission";

type StatusBadgeProps = {
  logged: LoggedSummary;
  isUndoing: boolean;
  onUndo: () => void;
};

export function LoggedStatusBadge({
  logged,
  isUndoing,
  onUndo,
}: StatusBadgeProps) {
  return (
    <div
      role="status"
      className={cn(
        "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold",
        SEMANTIC_TONES.emerald.badgeClassName
      )}
    >
      <Check className="size-3.5" aria-hidden="true" />
      <span>
        Logged <strong>{logged.name}</strong> for {format(logged.date, "MMM d")}
      </span>
      {logged.canUndo && (
        <button
          type="button"
          disabled={isUndoing}
          onClick={onUndo}
          className="inline-flex items-center gap-1 underline underline-offset-2 disabled:opacity-50"
        >
          <Undo2 className="size-3" aria-hidden="true" />
          Undo
        </button>
      )}
    </div>
  );
}

type FailureAlertProps = {
  activityName: string;
  isRetrying: boolean;
  onRetry: () => void;
};

export function SubmissionFailureAlert({
  activityName,
  isRetrying,
  onRetry,
}: FailureAlertProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
    >
      <span>
        Could not save <strong>{activityName}</strong>. Your inputs were kept.
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isRetrying}
        onClick={onRetry}
        className="h-7 gap-1 px-2.5 text-xs"
      >
        <RotateCcw className="size-3" aria-hidden="true" />
        Retry
      </Button>
    </div>
  );
}
