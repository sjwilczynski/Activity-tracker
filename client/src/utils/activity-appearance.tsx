import {
  Bike,
  BookOpen,
  CircleDot,
  Dumbbell,
  Footprints,
  Minus,
  Mountain,
  Sun,
  Thermometer,
  Waves,
  Wind,
} from "lucide-react";
import type { ReactNode } from "react";
import { hashString } from "./colors";

export type ActivityColorToken = {
  chipBg: string;
  text: string;
  border: string;
  badgeClassName: string;
};

/**
 * Shared accessible light + dark semantic tones (>=5.5:1 text contrast on both
 * tinted chip surfaces and card backgrounds).
 */
export const SEMANTIC_TONES = {
  terracotta: {
    chipBg: "bg-[#fcece4] dark:bg-[#3b2218]",
    text: "text-[#9e3f18] dark:text-[#f5a984]",
    border:
      "border-[#e8b8a2] dark:border-[#7c442c] hover:border-[#b84c20] dark:hover:border-[#f5a984]",
    badgeClassName:
      "border border-[#e8b8a2] bg-[#fcece4] text-[#9e3f18] dark:border-[#7c442c] dark:bg-[#3b2218] dark:text-[#f5a984]",
  },
  ocean: {
    chipBg: "bg-[#e7f1fb] dark:bg-[#1b314d]",
    text: "text-[#235789] dark:text-[#8ec0f2]",
    border:
      "border-[#a9cae8] dark:border-[#3e6899] hover:border-[#2c6199] dark:hover:border-[#8ec0f2]",
    badgeClassName:
      "border border-[#a9cae8] bg-[#e7f1fb] text-[#235789] dark:border-[#3e6899] dark:bg-[#1b314d] dark:text-[#8ec0f2]",
  },
  emerald: {
    chipBg: "bg-[#e3f4eb] dark:bg-[#163628]",
    text: "text-[#14633c] dark:text-[#6ed39e]",
    border:
      "border-[#9bd2b4] dark:border-[#2d6e4f] hover:border-[#1a7347] dark:hover:border-[#6ed39e]",
    badgeClassName:
      "border border-[#9bd2b4] bg-[#e3f4eb] text-[#14633c] dark:border-[#2d6e4f] dark:bg-[#163628] dark:text-[#6ed39e]",
  },
  amber: {
    chipBg: "bg-[#fbf2dc] dark:bg-[#382b12]",
    text: "text-[#855808] dark:text-[#f0ca6b]",
    border:
      "border-[#e4c67c] dark:border-[#7a5e22] hover:border-[#9c690b] dark:hover:border-[#f0ca6b]",
    badgeClassName:
      "border border-[#e4c67c] bg-[#fbf2dc] text-[#855808] dark:border-[#7a5e22] dark:bg-[#382b12] dark:text-[#f0ca6b]",
  },
  berry: {
    chipBg: "bg-[#fbeaf0] dark:bg-[#3b1d2a]",
    text: "text-[#9e2c4b] dark:text-[#f29cb4]",
    border:
      "border-[#e4aec0] dark:border-[#7d3b54] hover:border-[#b03457] dark:hover:border-[#f29cb4]",
    badgeClassName:
      "border border-[#e4aec0] bg-[#fbeaf0] text-[#9e2c4b] dark:border-[#7d3b54] dark:bg-[#3b1d2a] dark:text-[#f29cb4]",
  },
  violet: {
    chipBg: "bg-[#f1ecfc] dark:bg-[#2a2146]",
    text: "text-[#5b34a8] dark:text-[#c3a8ff]",
    border:
      "border-[#c5b2ee] dark:border-[#584491] hover:border-[#6c42bf] dark:hover:border-[#c3a8ff]",
    badgeClassName:
      "border border-[#c5b2ee] bg-[#f1ecfc] text-[#5b34a8] dark:border-[#584491] dark:bg-[#2a2146] dark:text-[#c3a8ff]",
  },
} as const satisfies Record<string, ActivityColorToken>;

const INACTIVE_COLOR_TOKEN: ActivityColorToken = {
  chipBg: "bg-[#eef2f6] dark:bg-[#243248]",
  text: "text-[#4a5a6e] dark:text-[#a8b8ce]",
  border:
    "border-[#cfdbe6] dark:border-[#3b4e6b] hover:border-[#7d96b3] dark:hover:border-[#7c94b8]",
  badgeClassName:
    "border border-[#cfdbe6] bg-[#eef2f6] text-[#4a5a6e] dark:border-[#3b4e6b] dark:bg-[#243248] dark:text-[#a8b8ce]",
};

const ACTIVITY_COLOR_PALETTE: ReadonlyArray<ActivityColorToken> = [
  SEMANTIC_TONES.terracotta,
  SEMANTIC_TONES.ocean,
  SEMANTIC_TONES.emerald,
  SEMANTIC_TONES.amber,
  SEMANTIC_TONES.berry,
  SEMANTIC_TONES.violet,
];

/** Deterministic accessible color token per activity name (muted neutral for inactive entries). */
export function getActivityColorToken(
  name: string,
  active = true
): ActivityColorToken {
  if (!active) return INACTIVE_COLOR_TOKEN;
  const normalized = name.toLowerCase().trim();
  const index = hashString(normalized) % ACTIVITY_COLOR_PALETTE.length;
  return ACTIVITY_COLOR_PALETTE[index];
}

const SPORT_ICONS: Record<string, (className?: string) => ReactNode> = {
  siłka: (cls) => <Dumbbell className={cls ?? "size-4"} />,
  gym: (cls) => <Dumbbell className={cls ?? "size-4"} />,
  strength: (cls) => <Dumbbell className={cls ?? "size-4"} />,
  running: (cls) => <Footprints className={cls ?? "size-4"} />,
  bieganie: (cls) => <Footprints className={cls ?? "size-4"} />,
  jogging: (cls) => <Footprints className={cls ?? "size-4"} />,
  swimming: (cls) => <Waves className={cls ?? "size-4"} />,
  basen: (cls) => <Waves className={cls ?? "size-4"} />,
  pływanie: (cls) => <Waves className={cls ?? "size-4"} />,
  cycling: (cls) => <Bike className={cls ?? "size-4"} />,
  rower: (cls) => <Bike className={cls ?? "size-4"} />,
  football: (cls) => <CircleDot className={cls ?? "size-4"} />,
  yoga: (cls) => <Sun className={cls ?? "size-4"} />,
  joga: (cls) => <Sun className={cls ?? "size-4"} />,
  meditation: (cls) => <Wind className={cls ?? "size-4"} />,
  reading: (cls) => <BookOpen className={cls ?? "size-4"} />,
  hiking: (cls) => <Mountain className={cls ?? "size-4"} />,
  sick: (cls) => <Thermometer className={cls ?? "size-4"} />,
  chory: (cls) => <Thermometer className={cls ?? "size-4"} />,
};

/**
 * Renders a sport icon for known activities, a muted dash for inactive/rest
 * entries, or a crisp 2-letter monogram for custom activity names.
 */
export function getActivityGlyph(
  name: string,
  active = true,
  className = "size-4"
): ReactNode {
  if (!active) return <Minus aria-hidden="true" className={className} />;
  const factory = SPORT_ICONS[name.toLowerCase().trim()];
  if (factory) return factory(className);
  const trimmed = name.trim();
  const monogram = trimmed ? trimmed.slice(0, 2) : "?";
  return (
    <span
      aria-hidden="true"
      className="text-[11px] font-bold leading-none tracking-tight select-none"
    >
      {monogram}
    </span>
  );
}
