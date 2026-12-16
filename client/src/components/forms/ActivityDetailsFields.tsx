import { useId } from "react";
import { LIMITS } from "../../../../shared/constants";
import type { Intensity } from "../../data";
import { cn } from "../../utils/cn";
import { intensityLabels } from "../../utils/intensity";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { activityFormOptions, withActivityForm } from "./activityForm";
import { getErrorMessage } from "./adapters";
import { descriptionSchema, timeSpentSchema } from "./schemas";

const INTENSITY_OPTIONS: ReadonlyArray<{
  value: Intensity | "";
  label: string;
}> = [
  { value: "", label: "None" },
  { value: "low", label: intensityLabels.low },
  { value: "medium", label: intensityLabels.medium },
  { value: "high", label: intensityLabels.high },
];

export const ActivityDetailsFields = withActivityForm({
  ...activityFormOptions,
  props: {
    layout: "panel" as "panel" | "stack",
    visible: true,
  },
  render: function ActivityDetailsFieldsRender({ form, layout, visible }) {
    const id = useId();
    const timeId = `${id}-time`;
    const timeErrorId = `${id}-time-error`;
    const descId = `${id}-description`;
    const descErrorId = `${id}-description-error`;
    const intensityLabelId = `${id}-intensity-label`;
    const isPanel = layout === "panel";

    // Keep detail field validators mounted even when collapsed so invalid
    // hidden values still block submit and trigger expansion.
    return (
      <div
        hidden={!visible}
        className={cn(
          isPanel
            ? "grid gap-4 rounded-xl border border-border/70 bg-background/70 p-4 sm:grid-cols-2"
            : "space-y-4"
        )}
      >
        <form.Field name="intensity">
          {(field) =>
            visible ? (
              <div className="space-y-1.5">
                <span
                  id={intensityLabelId}
                  className="block text-sm font-medium leading-none"
                >
                  Intensity
                </span>
                <div
                  className="grid grid-cols-4 gap-1.5"
                  role="group"
                  aria-labelledby={intensityLabelId}
                >
                  {INTENSITY_OPTIONS.map((opt) => {
                    const active = field.state.value === opt.value;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => field.handleChange(opt.value)}
                        className={cn(
                          "min-h-10 rounded-lg border text-xs font-semibold transition-colors",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-(--color-input-background) text-foreground hover:bg-secondary/60"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null
          }
        </form.Field>

        <form.Field
          name="timeSpent"
          validators={{ onChange: timeSpentSchema, onSubmit: timeSpentSchema }}
        >
          {(field) => {
            if (!visible) return null;
            const error = getErrorMessage(field.state.meta.errors);
            return (
              <div className="space-y-1.5">
                <Label htmlFor={timeId}>Time Spent (minutes)</Label>
                <Input
                  id={timeId}
                  type="number"
                  min={0}
                  max={LIMITS.MAX_TIME_SPENT}
                  step="any"
                  placeholder="e.g., 30"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                  aria-invalid={!!error}
                  aria-errormessage={error ? timeErrorId : undefined}
                  className="min-h-10 bg-(--color-input-background) tabular-nums"
                />
                {error && (
                  <p
                    id={timeErrorId}
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
            );
          }}
        </form.Field>

        <form.Field
          name="description"
          validators={{
            onChange: descriptionSchema,
            onSubmit: descriptionSchema,
          }}
        >
          {(field) => {
            if (!visible) return null;
            const error = getErrorMessage(field.state.meta.errors);
            return (
              <div className={cn("space-y-1.5", isPanel && "sm:col-span-2")}>
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={descId}>Description</Label>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {field.state.value.length}/{LIMITS.DESCRIPTION_MAX}
                  </span>
                </div>
                <Textarea
                  id={descId}
                  rows={isPanel ? 2 : 3}
                  placeholder="Add notes about your activity..."
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                  aria-invalid={!!error}
                  aria-errormessage={error ? descErrorId : undefined}
                  className="bg-(--color-input-background)"
                />
                {error && (
                  <p
                    id={descErrorId}
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
            );
          }}
        </form.Field>
      </div>
    );
  },
});
