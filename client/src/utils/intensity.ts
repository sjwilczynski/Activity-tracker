import type { Intensity } from "../data/types";
import { SEMANTIC_TONES } from "./activity-appearance";

export const intensityLabels: Record<Intensity, string> = {
  low: "Easy",
  medium: "Moderate",
  high: "Intense",
};

export const intensityBadgeClassNames: Record<Intensity, string> = {
  low: SEMANTIC_TONES.emerald.badgeClassName,
  medium: SEMANTIC_TONES.ocean.badgeClassName,
  high: SEMANTIC_TONES.berry.badgeClassName,
};
