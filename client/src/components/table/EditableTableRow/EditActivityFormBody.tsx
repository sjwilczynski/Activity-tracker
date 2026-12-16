import { useForm } from "@tanstack/react-form";
import { useEffect, useRef, useState } from "react";
import type { ActivityRecordWithId, CategoryOption } from "../../../data";
import { useAvailableCategories } from "../../../data";
import { useFeedbackToast } from "../../../hooks/useFeedbackToast";
import {
  CategoryAutocomplete,
  DatePicker,
  getErrorMessage,
} from "../../forms/adapters";
import { ActivityDetailsFields } from "../../forms/AddActivityForm/ActivityDetailsFields";
import {
  categoryOptionSchema,
  dateSchema,
  descriptionSchema,
  timeSpentSchema,
  type DetailedActivityFormValues,
} from "../../forms/schemas";
import { Button } from "../../ui/button";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { useEditActivityFormSubmit } from "./useEditActivityFormSubmit";

function EditActivityForm({
  record,
  onPendingChange,
}: {
  record: ActivityRecordWithId;
  onPendingChange: (pending: boolean) => void;
}) {
  const { onSubmit, isSuccess, isError, isPending } = useEditActivityFormSubmit(
    record.id
  );
  useEffect(() => {
    onPendingChange(isPending);
    return () => onPendingChange(false);
  }, [isPending, onPendingChange]);
  const { availableCategories } = useAvailableCategories();
  const closeRef = useRef<HTMLButtonElement>(null);

  useFeedbackToast(
    { isSuccess, isError },
    {
      successMessage: "Successfully edited activity",
      errorMessage: "Failed to edit activity",
      onSuccess: () => closeRef.current?.click(),
    }
  );

  const matchedCategory = availableCategories.find(
    (option) =>
      option.categoryId === record.categoryId && option.name === record.name
  );
  const initialCategory: CategoryOption = {
    name: record.name,
    categoryName: matchedCategory?.categoryName ?? "",
    categoryId: record.categoryId,
    active: record.active,
  };

  const defaultValues: DetailedActivityFormValues = {
    date: record.date,
    category: initialCategory,
    intensity: record.intensity ?? "",
    timeSpent: record.timeSpent?.toString() ?? "",
    description: record.description ?? "",
  };
  const form = useForm({
    defaultValues,
    onSubmit: ({ value }) => {
      onSubmit(value);
    },
  });

  return (
    <form
      className="space-y-4 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field
        name="date"
        validators={{
          onChange: dateSchema,
        }}
      >
        {(field) => (
          <DatePicker
            value={field.state.value}
            onChange={field.handleChange}
            onBlur={field.handleBlur}
            error={getErrorMessage(field.state.meta.errors)}
            label="Date"
          />
        )}
      </form.Field>
      <form.Field
        name="category"
        validators={{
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
          />
        )}
      </form.Field>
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
                {(descField) => (
                  <ActivityDetailsFields
                    layout="stack"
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
                )}
              </form.Field>
            )}
          </form.Field>
        )}
      </form.Field>
      <DialogFooter>
        <form.Subscribe selector={(state) => [state.canSubmit, state.isDirty]}>
          {([canSubmit, isDirty]) => (
            <>
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  ref={closeRef}
                >
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                variant="gradient"
                disabled={!canSubmit || !isDirty || isPending}
              >
                {isPending ? "Saving..." : "Save Changes"}
              </Button>
            </>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}

/**
 * Lazy-loaded dialog content. Keeping EditActivityForm inside DialogContent
 * lets Radix Portal unmount and reset form state automatically on close.
 */
export function EditActivityFormBody({
  record,
}: {
  record: ActivityRecordWithId;
}) {
  const [isPending, setIsPending] = useState(false);

  return (
    <DialogContent
      showCloseButton={!isPending}
      onEscapeKeyDown={(e) => {
        if (isPending) e.preventDefault();
      }}
      onInteractOutside={(e) => {
        if (isPending) e.preventDefault();
      }}
    >
      <DialogHeader>
        <DialogTitle>Edit Activity</DialogTitle>
        <DialogDescription>
          Make changes to your activity details
        </DialogDescription>
      </DialogHeader>
      <EditActivityForm record={record} onPendingChange={setIsPending} />
    </DialogContent>
  );
}
