import { addDays, format, isSameDay, lightFormat, startOfDay } from "date-fns";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { ActivityDetailsFields } from "../../components/forms/ActivityDetailsFields";
import { useActivityForm } from "../../components/forms/activityForm";
import {
  CategoryAutocomplete,
  DatePicker,
  getErrorMessage,
} from "../../components/forms/adapters";
import {
  categoryOptionSchema,
  createDefaultActivityFormValues,
  dateSchema,
  toActivityRecordServer,
} from "../../components/forms/schemas";
import { Button } from "../../components/ui/button";
import { CatchUpStrip } from "./CatchUpStrip";
import { FrequentActivityChips } from "./FrequentActivityChips";
import {
  LoggedStatusBadge,
  SubmissionFailureAlert,
} from "./SubmissionFeedback";
import {
  clampToToday,
  useLogActivitySubmission,
} from "./useLogActivitySubmission";
import {
  toLocalDayNumber,
  type FrequentActivity,
  type WelcomeMetrics,
} from "./welcome-metrics";
import { WorkbenchHeader } from "./WorkbenchHeader";

type Props = {
  metrics: Pick<
    WelcomeMetrics,
    | "frequentActivities"
    | "rolling14Days"
    | "latestByDay"
    | "suggestedNextDate"
    | "daysSinceLastLog"
  >;
  hasHistory: boolean;
};

export function LogActivityWorkbench({ metrics, hasHistory }: Props) {
  const [today] = useState(() => startOfDay(new Date()));
  const todayStr = lightFormat(today, "yyyy-MM-dd");
  const [showDetails, setShowDetails] = useState(false);
  const [initialDefaults] = useState(() =>
    createDefaultActivityFormValues(metrics.suggestedNextDate)
  );

  const form = useActivityForm({
    defaultValues: initialDefaults,
    onSubmitInvalid: ({ formApi }) => {
      const hasDetailError =
        formApi.getFieldMeta("timeSpent")?.errors.length ||
        formApi.getFieldMeta("description")?.errors.length;
      if (hasDetailError) setShowDetails(true);
    },
    onSubmit: ({ value }) => {
      submission.submit(toActivityRecordServer(value), value.date, "form");
    },
  });

  const submission = useLogActivitySubmission({
    onSuccessAdvance: (submittedDate, nextDate, resetForm) => {
      const currentDate = form.state.values.date;
      const targetDate = isSameDay(currentDate, submittedDate)
        ? nextDate
        : currentDate;
      if (resetForm) form.reset();
      form.setFieldValue("date", targetDate);
    },
    onUndoRestoreDate: (restoredDate) => {
      form.setFieldValue("date", restoredDate);
    },
    onRetryForm: () => {
      void form.handleSubmit();
    },
  });

  const selectDate = (nextDate: Date) => {
    form.setFieldValue("date", clampToToday(nextDate, today));
  };

  const handleQuickChipSelect = (
    item: FrequentActivity,
    selectedDate: Date
  ) => {
    if (showDetails) {
      form.setFieldValue("category", {
        name: item.name,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        active: item.active,
      });
      return;
    }
    submission.submit(
      {
        date: lightFormat(selectedDate, "yyyy-MM-dd"),
        name: item.name,
        categoryId: item.categoryId,
      },
      selectedDate,
      "chip"
    );
  };

  return (
    <section
      aria-labelledby="log-activity-heading"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-5"
    >
      <form.Subscribe selector={(state) => state.values.date}>
        {(selectedDate) => {
          const selectedDateStr = lightFormat(selectedDate, "yyyy-MM-dd");
          const existingActivityName = metrics.latestByDay.get(
            toLocalDayNumber(selectedDate)
          )?.name;
          return (
            <>
              <WorkbenchHeader
                hasHistory={hasHistory}
                selectedDate={selectedDate}
                isTodaySelected={isSameDay(selectedDate, today)}
                daysSinceLastLog={metrics.daysSinceLastLog}
                existingActivityName={existingActivityName}
                onPrevDay={() => selectDate(addDays(selectedDate, -1))}
                onSkipDay={() => selectDate(addDays(selectedDate, 1))}
                onJumpToday={() => selectDate(today)}
              />

              {hasHistory && (
                <CatchUpStrip
                  days={metrics.rolling14Days}
                  selectedDateStr={selectedDateStr}
                  onSelectDate={selectDate}
                />
              )}

              <form.Subscribe selector={(state) => state.values.category.name}>
                {(selectedName) => (
                  <FrequentActivityChips
                    items={metrics.frequentActivities}
                    heading={
                      showDetails
                        ? "Pick a frequent activity to pre-fill"
                        : `One-tap log for ${format(selectedDate, "EEE, MMM d")}`
                    }
                    selectedName={showDetails ? selectedName : undefined}
                    disabled={submission.isAdding}
                    onSelect={(item) =>
                      handleQuickChipSelect(item, selectedDate)
                    }
                  />
                )}
              </form.Subscribe>
            </>
          );
        }}
      </form.Subscribe>

      <form
        className="space-y-4 border-t border-border/70 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-start">
          <form.Field
            name="category"
            validators={{
              onSubmit: categoryOptionSchema,
              onChange: categoryOptionSchema,
            }}
          >
            {(field) => (
              <CategoryAutocomplete
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
                error={getErrorMessage(field.state.meta.errors)}
                label="Activity name"
                triggerClassName="min-h-11 sm:min-h-10"
              />
            )}
          </form.Field>

          <form.Field
            name="date"
            validators={{ onChange: dateSchema, onSubmit: dateSchema }}
          >
            {(field) => (
              <DatePicker
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
                error={getErrorMessage(field.state.meta.errors)}
                label="Date"
                showDayOfWeek={false}
                max={todayStr}
                inputClassName="min-h-11 sm:min-h-10"
              />
            )}
          </form.Field>

          <div className="sm:pt-[22px]">
            <Button
              type="submit"
              variant="gradient"
              disabled={submission.isAdding}
              className="min-h-11 sm:min-h-10 w-full sm:w-auto px-6"
            >
              {submission.isAdding ? "Logging..." : "Log Activity"}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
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

          {submission.loggedSummary && (
            <LoggedStatusBadge
              logged={submission.loggedSummary}
              isUndoing={submission.isUndoing}
              onUndo={submission.undo}
            />
          )}
        </div>

        {submission.failedName && (
          <SubmissionFailureAlert
            activityName={submission.failedName}
            isRetrying={submission.isAdding}
            onRetry={submission.retry}
          />
        )}

        <ActivityDetailsFields
          form={form}
          layout="panel"
          visible={showDetails}
        />
      </form>
    </section>
  );
}
