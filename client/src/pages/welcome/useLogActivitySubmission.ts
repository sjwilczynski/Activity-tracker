import { addDays, isAfter, startOfDay } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import type { ActivityRecordServer } from "../../data";
import { useAddActivities, useDeleteActivity } from "../../data/mutations";

export type LoggedSummary = {
  name: string;
  date: Date;
  canUndo: boolean;
};

type LastLoggedRecord = {
  id: string | null;
  name: string;
  date: Date;
};

type FailedSubmission =
  | { kind: "form"; name: string }
  | { kind: "chip"; record: ActivityRecordServer; date: Date };

export function clampToToday(date: Date, today: Date): Date {
  const day = startOfDay(date);
  return isAfter(day, today) ? today : day;
}

export function useLogActivitySubmission({
  onSuccessAdvance,
  onUndoRestoreDate,
  onRetryForm,
}: {
  onSuccessAdvance: (
    submittedDate: Date,
    nextDate: Date,
    resetForm: boolean
  ) => void;
  onUndoRestoreDate: (restoredDate: Date) => void;
  onRetryForm: () => void;
}) {
  const addMutation = useAddActivities();
  const deleteMutation = useDeleteActivity();

  const [lastLogged, setLastLogged] = useState<LastLoggedRecord | null>(null);
  const [failedSubmission, setFailedSubmission] =
    useState<FailedSubmission | null>(null);

  const submit = (
    record: ActivityRecordServer,
    date: Date,
    source: "form" | "chip"
  ) => {
    if (addMutation.isPending) return;
    setFailedSubmission(null);

    addMutation.mutate([record], {
      onSuccess: (created) => {
        const nextDate = clampToToday(addDays(date, 1), startOfDay(new Date()));
        setLastLogged({
          id: created?.[0]?.id ?? null,
          name: record.name,
          date,
        });
        onSuccessAdvance(date, nextDate, source === "form");
      },
      onError: () => {
        setFailedSubmission(
          source === "form"
            ? { kind: "form", name: record.name }
            : { kind: "chip", record, date }
        );
      },
    });
  };

  const undo = () => {
    if (!lastLogged?.id || deleteMutation.isPending) return;
    const { id, name, date } = lastLogged;
    deleteMutation.mutate(id, {
      onSuccess: () => {
        setLastLogged(null);
        onUndoRestoreDate(date);
        toast.success(`Removed ${name}`);
      },
      onError: () => {
        toast.error(`Could not undo ${name}`);
      },
    });
  };

  const retry = () => {
    if (!failedSubmission) return;
    if (failedSubmission.kind === "form") {
      onRetryForm();
      return;
    }
    submit(failedSubmission.record, failedSubmission.date, "chip");
  };

  const loggedSummary: LoggedSummary | null =
    lastLogged && !failedSubmission
      ? {
          name: lastLogged.name,
          date: lastLogged.date,
          canUndo: lastLogged.id !== null,
        }
      : null;

  return {
    isAdding: addMutation.isPending,
    isUndoing: deleteMutation.isPending,
    loggedSummary,
    failedName: failedSubmission
      ? failedSubmission.kind === "form"
        ? failedSubmission.name
        : failedSubmission.record.name
      : null,
    submit,
    undo,
    retry,
  };
}
