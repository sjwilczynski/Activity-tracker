import { addDays, format, isAfter, lightFormat, startOfDay } from "date-fns";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ActivityRecordServer, ActivityRecordWithId } from "../../../data";
import { useAddActivities, useDeleteActivity } from "../../../data/mutations";

export type SubmissionSnapshot = {
  record: ActivityRecordServer;
  date: Date;
  knownIds: ReadonlySet<string>;
  resetFormOnSuccess: boolean;
};

export function clampToToday(date: Date, today: Date): Date {
  const day = startOfDay(date);
  return isAfter(day, today) ? today : day;
}

export function useLogActivitySubmission({
  activities,
  onSuccessAdvance,
  onUndoRestoreDate,
}: {
  activities: ActivityRecordWithId[];
  onSuccessAdvance: (nextDate: Date, resetForm: boolean) => void;
  onUndoRestoreDate: (restoredDate: Date) => void;
}) {
  const addMutation = useAddActivities();
  const deleteMutation = useDeleteActivity();

  const activitiesRef = useRef(activities);
  const isAddPendingRef = useRef(false);
  useEffect(() => {
    activitiesRef.current = activities;
  }, [activities]);
  useEffect(() => {
    isAddPendingRef.current = addMutation.isPending;
  }, [addMutation.isPending]);

  const [lastSubmitted, setLastSubmitted] = useState<SubmissionSnapshot | null>(
    null
  );
  const [failedSubmission, setFailedSubmission] =
    useState<SubmissionSnapshot | null>(null);

  const submitRecord = (
    record: ActivityRecordServer,
    date: Date,
    resetFormOnSuccess: boolean
  ) => {
    // Check live ref so toast Retry actions also obey the double-submit guard.
    if (isAddPendingRef.current) return;
    isAddPendingRef.current = true;
    const knownIds = new Set(activitiesRef.current.map((entry) => entry.id));
    setFailedSubmission(null);

    addMutation.mutate([record], {
      onSuccess: () => {
        isAddPendingRef.current = false;
        const nextDate = clampToToday(addDays(date, 1), startOfDay(new Date()));
        setLastSubmitted({ record, date, knownIds, resetFormOnSuccess });
        onSuccessAdvance(nextDate, resetFormOnSuccess);
        toast.success(`Logged ${record.name} for ${format(date, "MMM d")}`);
      },
      onError: () => {
        isAddPendingRef.current = false;
        setFailedSubmission({ record, date, knownIds, resetFormOnSuccess });
        toast.error(`Failed to log ${record.name}`, {
          action: {
            label: "Retry",
            onClick: () => submitRecord(record, date, resetFormOnSuccess),
          },
        });
      },
    });
  };

  // Match the newly created entry after query refetch so Undo deletes the exact record.
  const undoTarget = lastSubmitted
    ? (activities.find(
        (entry) =>
          !lastSubmitted.knownIds.has(entry.id) &&
          entry.name === lastSubmitted.record.name &&
          lightFormat(entry.date, "yyyy-MM-dd") === lastSubmitted.record.date
      ) ?? activities.find((entry) => !lastSubmitted.knownIds.has(entry.id)))
    : undefined;

  const handleUndo = () => {
    if (!lastSubmitted || !undoTarget || deleteMutation.isPending) return;
    const { record, date } = lastSubmitted;
    deleteMutation.mutate(undoTarget.id, {
      onSuccess: () => {
        setLastSubmitted(null);
        onUndoRestoreDate(date);
        toast.success(`Removed ${record.name}`);
      },
      onError: () => {
        toast.error(`Could not undo ${record.name}`);
      },
    });
  };

  const retryFailed = () => {
    if (!failedSubmission) return;
    submitRecord(
      failedSubmission.record,
      failedSubmission.date,
      failedSubmission.resetFormOnSuccess
    );
  };

  return {
    isAdding: addMutation.isPending,
    isUndoing: deleteMutation.isPending,
    lastSubmitted,
    failedSubmission,
    undoTarget,
    submitRecord,
    handleUndo,
    retryFailed,
  };
}
