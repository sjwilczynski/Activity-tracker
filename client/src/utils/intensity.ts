import type { Intensity } from "../data/types";
import { SEMANTIC_TONES } from "./activity-appearance";

export const intensityLabels: Record<Intensity, string> = {
  low: "Easy",
  medium: "Moderate",
  high: "Intense",
};

export const intensityStyles: Record<Intensity, { badgeClassName: string }> = {
  low: { badgeClassName: SEMANTIC_TONES.emerald.badgeClassName },
  medium: { badgeClassName: SEMANTIC_TONES.ocean.badgeClassName },
  high: { badgeClassName: SEMANTIC_TONES.berry.badgeClassName },
};
