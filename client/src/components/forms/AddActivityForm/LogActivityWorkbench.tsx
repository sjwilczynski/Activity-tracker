import { useForm } from "@tanstack/react-form";
import { addDays, isSameDay, lightFormat, startOfDay } from "date-fns";
import { useMemo, useState } from "react";
import type {
  ActivityRecordServer,
  ActivityRecordWithId,
  CategoryOption,
  Intensity,
} from "../../../data";
import {
  toLocalDayNumber,
  type CatchUpDaySlot,
  type FrequentActivity,
} from "../../../pages/welcome-metrics";
import { Button } from "../../ui/button";
import { CategoryAutocomplete, DatePicker, getErrorMessage } from "../adapters";
import {
  categoryOptionSchema,
  dateSchema,
  descriptionSchema,
  timeSpentSchema,
  type DetailedActivityFormValues,
} from "../schemas";
import { ActivityDetailsFields } from "./ActivityDetailsFields";
import { CatchUpStrip } from "./CatchUpStrip";
import { FrequentActivityChips } from "./FrequentActivityChips";
import { SubmissionStatusBar } from "./SubmissionStatusBar";
import {
  clampToToday,
  useLogActivitySubmission,
} from "./useLogActivitySubmission";
import { WorkbenchHeader } from "./WorkbenchHeader";

const emptyCategory: CategoryOption = {
  name: "",
  active: false,
  categoryName: "",
  categoryId: "",
};

type Props = {
  activities: ActivityRecordWithId[];
  frequentActivities: FrequentActivity[];
  rolling14Days: CatchUpDaySlot[];
  latestByDay: ReadonlyMap<number, ActivityRecordWithId>;
  suggestedNextDate: Date;
  daysSinceLastLog: number | null;
};

export function LogActivityWorkbench({
  activities,
  frequentActivities,
  rolling14Days,
  latestByDay,
  suggestedNextDate,
  daysSinceLastLog,
}: Props) {
  const today = startOfDay(new Date());
  const todayStr = lightFormat(today, "yyyy-MM-dd");

  const [showDetails, setShowDetails] = useState(false);
  const [dateEdited, setDateEdited] = useState(false);
  const [submitCount, setSubmitCount] = useState(0);

  // Once the user interacts or submits (`dateEdited`), keep defaults anchored to
  // explicit resets so TanStack Form never reverts a backfilled or advanced date.
  const [formDefaults, setFormDefaults] = useState<DetailedActivityFormValues>(
    () => ({
      date: suggestedNextDate,
      category: emptyCategory,
      intensity: "",
      timeSpent: "",
      description: "",
    })
  );

  const defaultValues = useMemo(
    () =>
      dateEdited ? formDefaults : { ...formDefaults, date: suggestedNextDate },
    [dateEdited, formDefaults, suggestedNextDate]
  );

  const form = useForm({
    defaultValues,
    onSubmitInvalid: ({ formApi }) => {
      const hasDetailError =
        formApi.getFieldMeta("timeSpent")?.errors.length ||
        formApi.getFieldMeta("description")?.errors.length;
      if (hasDetailError) setShowDetails(true);
    },
    onSubmit: ({ value }) => {
      const record: ActivityRecordServer = {
        date: lightFormat(value.date, "yyyy-MM-dd"),
        name: value.category.name,
        categoryId: value.category.categoryId,
      };
      if (value.intensity) record.intensity = value.intensity as Intensity;
      if (value.timeSpent.trim() !== "") {
        record.timeSpent = Number(value.timeSpent.trim());
      }
      if (value.description.trim()) {
        record.description = value.description.trim();
      }
      submission.submitRecord(record, value.date, true);
    },
  });

  const submission = useLogActivitySubmission({
    activities,
    onSuccessAdvance: (nextDate, resetForm) => {
      setDateEdited(true);
      if (resetForm) {
        const nextDefaults: DetailedActivityFormValues = {
          date: nextDate,
          category: emptyCategory,
          intensity: "",
          timeSpent: "",
          description: "",
        };
        setFormDefaults(nextDefaults);
        form.reset(nextDefaults);
        setSubmitCount((c) => c + 1);
      } else {
        form.setFieldValue("date", nextDate);
      }
    },
    onUndoRestoreDate: (restoredDate) => {
      setDateEdited(true);
      form.setFieldValue("date", restoredDate);
    },
  });

  const selectDate = (nextDate: Date) => {
    setDateEdited(true);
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
    submission.submitRecord(
      {
        date: lightFormat(selectedDate, "yyyy-MM-dd"),
        name: item.name,
        categoryId: item.categoryId,
      },
      selectedDate,
      false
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
          const existingOnSelectedDay = latestByDay.get(
            toLocalDayNumber(selectedDate)
          );
          return (
            <>
              <WorkbenchHeader
                hasHistory={activities.length > 0}
                selectedDate={selectedDate}
                isTodaySelected={isSameDay(selectedDate, today)}
                daysSinceLastLog={daysSinceLastLog}
                existingOnSelectedDay={existingOnSelectedDay}
                onPrevDay={() => selectDate(addDays(selectedDate, -1))}
                onSkipDay={() => selectDate(addDays(selectedDate, 1))}
                onJumpToday={() => selectDate(today)}
              />

              {activities.length > 0 && (
                <CatchUpStrip
                  days={rolling14Days}
                  selectedDateStr={selectedDateStr}
                  onSelectDate={selectDate}
                />
              )}

              <form.Subscribe selector={(state) => state.values.category.name}>
                {(selectedName) => (
                  <FrequentActivityChips
                    items={frequentActivities}
                    selectedDate={selectedDate}
                    selectedName={selectedName}
                    showDetails={showDetails}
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
                key={submitCount}
                value={field.state.value}
                onChange={field.handleChange}
                onBlur={field.handleBlur}
                error={getErrorMessage(field.state.meta.errors)}
                label="Activity name"
                autoFocus={submitCount > 0}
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
                onChange={(next) => {
                  setDateEdited(true);
                  field.handleChange(next);
                }}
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

        <SubmissionStatusBar
          showDetails={showDetails}
          onToggleDetails={() => setShowDetails((prev) => !prev)}
          lastSubmitted={submission.lastSubmitted}
          failedSubmission={submission.failedSubmission}
          undoTarget={submission.undoTarget}
          isAdding={submission.isAdding}
          isUndoing={submission.isUndoing}
          onUndo={submission.handleUndo}
          onRetry={submission.retryFailed}
        />

        {/* Keep detail field validators mounted even when collapsed so invalid hidden values cannot submit. */}
        <form.Field name="intensity">
          {(intensityField) => (
            <form.Field
              name="timeSpent"
              validators={{
                onChange: timeSpentSchema,
                onSubmit: timeSpentSchema,
              }}
            >
              {(timeField) => (
                <form.Field
                  name="description"
                  validators={{
                    onChange: descriptionSchema,
                    onSubmit: descriptionSchema,
                  }}
                >
                  {(descField) =>
                    showDetails ? (
                      <ActivityDetailsFields
                        intensity={intensityField.state.value}
                        onIntensityChange={intensityField.handleChange}
                        timeSpent={timeField.state.value}
                        onTimeSpentChange={timeField.handleChange}
                        onTimeSpentBlur={timeField.handleBlur}
                        timeSpentError={getErrorMessage(
                          timeField.state.meta.errors
                        )}
                        description={descField.state.value}
                        onDescriptionChange={descField.handleChange}
                        onDescriptionBlur={descField.handleBlur}
                        descriptionError={getErrorMessage(
                          descField.state.meta.errors
                        )}
                      />
                    ) : null
                  }
                </form.Field>
              )}
            </form.Field>
          )}
        </form.Field>
      </form>
    </section>
  );
}
