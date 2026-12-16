import { format } from "date-fns";
import { Check, ChevronDown, ChevronUp, RotateCcw, Undo2 } from "lucide-react";
import type { ActivityRecordWithId } from "../../../data";
import { SEMANTIC_TONES } from "../../../utils/activity-appearance";
import { cn } from "../../../utils/cn";
import { Button } from "../../ui/button";
import type { SubmissionSnapshot } from "./useLogActivitySubmission";

type Props = {
  showDetails: boolean;
  onToggleDetails: () => void;
  lastSubmitted: SubmissionSnapshot | null;
  failedSubmission: SubmissionSnapshot | null;
  undoTarget: ActivityRecordWithId | undefined;
  isAdding: boolean;
  isUndoing: boolean;
  onUndo: () => void;
  onRetry: () => void;
};

export function SubmissionStatusBar({
  showDetails,
  onToggleDetails,
  lastSubmitted,
  failedSubmission,
  undoTarget,
  isAdding,
  isUndoing,
  onUndo,
  onRetry,
}: Props) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleDetails}
          aria-expanded={showDetails}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {showDetails ? (
            <>
              <ChevronUp className="size-4" aria-hidden="true" />
              Hide optional details
            </>
          ) : (
            <>
              <ChevronDown className="size-4" aria-hidden="true" />
              Add intensity, duration, or notes
            </>
          )}
        </button>

        {lastSubmitted && !failedSubmission && (
          <div
            role="status"
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold",
              SEMANTIC_TONES.emerald.badgeClassName
            )}
          >
            <Check className="size-3.5" aria-hidden="true" />
            <span>
              Logged <strong>{lastSubmitted.record.name}</strong> for{" "}
              {format(lastSubmitted.date, "MMM d")}
            </span>
            {undoTarget && (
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
        )}
      </div>

      {failedSubmission && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
        >
          <span>
            Could not save <strong>{failedSubmission.record.name}</strong>. Your
            inputs were kept.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isAdding}
            onClick={onRetry}
            className="h-7 gap-1 px-2.5 text-xs"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}
    </>
  );
}
