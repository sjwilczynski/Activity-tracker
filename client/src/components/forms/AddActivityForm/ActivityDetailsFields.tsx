import { useId } from "react";
import { LIMITS } from "../../../../../shared/constants";
import type { Intensity } from "../../../data";
import { cn } from "../../../utils/cn";
import { intensityLabels } from "../../../utils/intensity";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Textarea } from "../../ui/textarea";

const INTENSITY_OPTIONS: ReadonlyArray<{
  value: Intensity | "";
  label: string;
}> = [
  { value: "", label: "None" },
  { value: "low", label: intensityLabels.low },
  { value: "medium", label: intensityLabels.medium },
  { value: "high", label: intensityLabels.high },
];

type Props = {
  intensity: Intensity | "";
  onIntensityChange: (value: Intensity | "") => void;
  timeSpent: string;
  onTimeSpentChange: (value: string) => void;
  onTimeSpentBlur: () => void;
  timeSpentError?: string;
  description: string;
  onDescriptionChange: (value: string) => void;
  onDescriptionBlur: () => void;
  descriptionError?: string;
  layout?: "panel" | "stack";
};

export function ActivityDetailsFields({
  intensity,
  onIntensityChange,
  timeSpent,
  onTimeSpentChange,
  onTimeSpentBlur,
  timeSpentError,
  description,
  onDescriptionChange,
  onDescriptionBlur,
  descriptionError,
  layout = "panel",
}: Props) {
  const id = useId();
  const timeId = `${id}-time`;
  const timeErrorId = `${id}-time-error`;
  const descId = `${id}-description`;
  const descErrorId = `${id}-description-error`;
  const intensityLabelId = `${id}-intensity-label`;

  const isPanel = layout === "panel";

  return (
    <div
      className={cn(
        isPanel
          ? "grid gap-4 rounded-xl border border-border/70 bg-background/70 p-4 sm:grid-cols-2"
          : "space-y-4"
      )}
    >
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
            const active = intensity === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                aria-pressed={active}
                onClick={() => onIntensityChange(opt.value)}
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

      <div className="space-y-1.5">
        <Label htmlFor={timeId}>Time Spent (minutes)</Label>
        <Input
          id={timeId}
          type="number"
          min={0}
          max={LIMITS.MAX_TIME_SPENT}
          step="any"
          placeholder="e.g., 30"
          value={timeSpent}
          onChange={(e) => onTimeSpentChange(e.target.value)}
          onBlur={onTimeSpentBlur}
          aria-invalid={!!timeSpentError}
          aria-errormessage={timeSpentError ? timeErrorId : undefined}
          className="min-h-10 bg-(--color-input-background) tabular-nums"
        />
        {timeSpentError && (
          <p id={timeErrorId} role="alert" className="text-xs text-destructive">
            {timeSpentError}
          </p>
        )}
      </div>

      <div className={cn("space-y-1.5", isPanel && "sm:col-span-2")}>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={descId}>Description</Label>
          <span className="text-xs text-muted-foreground tabular-nums">
            {description.length}/{LIMITS.DESCRIPTION_MAX}
          </span>
        </div>
        <Textarea
          id={descId}
          rows={isPanel ? 2 : 3}
          placeholder="Add notes about your activity..."
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          onBlur={onDescriptionBlur}
          aria-invalid={!!descriptionError}
          aria-errormessage={descriptionError ? descErrorId : undefined}
          className="bg-(--color-input-background)"
        />
        {descriptionError && (
          <p id={descErrorId} role="alert" className="text-xs text-destructive">
            {descriptionError}
          </p>
        )}
      </div>
    </div>
  );
}
