import type { Intensity } from "../data/types";
import { cn } from "../utils/cn";
import { intensityBadgeClassNames, intensityLabels } from "../utils/intensity";

export function IntensityBadge({ intensity }: { intensity: string }) {
  const key = intensity as Intensity;
  const badgeClassName = intensityBadgeClassNames[key];
  const label = intensityLabels[key];
  if (!badgeClassName || !label) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold leading-tight",
        badgeClassName
      )}
    >
      {label}
    </span>
  );
}
