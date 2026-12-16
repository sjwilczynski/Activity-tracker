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
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { hashString } from "./colors";

export type ActivityColorToken = {
  chipBg: string;
  text: string;
  border: string;
  badgeClassName: string;
};

function makeTone(
  chipBg: string,
  text: string,
  border: string,
  hoverBorder: string
): ActivityColorToken {
  return {
    chipBg,
    text,
    border: `${border} ${hoverBorder}`,
    badgeClassName: `border ${border} ${chipBg} ${text}`,
  };
}

/**
 * Shared accessible light + dark semantic tones (>=5.5:1 text contrast on both
 * tinted chip surfaces and card backgrounds).
 */
export const SEMANTIC_TONES = {
  terracotta: makeTone(
    "bg-[#fcece4] dark:bg-[#3b2218]",
    "text-[#9e3f18] dark:text-[#f5a984]",
    "border-[#e8b8a2] dark:border-[#7c442c]",
    "hover:border-[#b84c20] dark:hover:border-[#f5a984]"
  ),
  ocean: makeTone(
    "bg-[#e7f1fb] dark:bg-[#1b314d]",
    "text-[#235789] dark:text-[#8ec0f2]",
    "border-[#a9cae8] dark:border-[#3e6899]",
    "hover:border-[#2c6199] dark:hover:border-[#8ec0f2]"
  ),
  emerald: makeTone(
    "bg-[#e3f4eb] dark:bg-[#163628]",
    "text-[#14633c] dark:text-[#6ed39e]",
    "border-[#9bd2b4] dark:border-[#2d6e4f]",
    "hover:border-[#1a7347] dark:hover:border-[#6ed39e]"
  ),
  amber: makeTone(
    "bg-[#fbf2dc] dark:bg-[#382b12]",
    "text-[#855808] dark:text-[#f0ca6b]",
    "border-[#e4c67c] dark:border-[#7a5e22]",
    "hover:border-[#9c690b] dark:hover:border-[#f0ca6b]"
  ),
  berry: makeTone(
    "bg-[#fbeaf0] dark:bg-[#3b1d2a]",
    "text-[#9e2c4b] dark:text-[#f29cb4]",
    "border-[#e4aec0] dark:border-[#7d3b54]",
    "hover:border-[#b03457] dark:hover:border-[#f29cb4]"
  ),
  violet: makeTone(
    "bg-[#f1ecfc] dark:bg-[#2a2146]",
    "text-[#5b34a8] dark:text-[#c3a8ff]",
    "border-[#c5b2ee] dark:border-[#584491]",
    "hover:border-[#6c42bf] dark:hover:border-[#c3a8ff]"
  ),
} as const satisfies Record<string, ActivityColorToken>;

const INACTIVE_COLOR_TOKEN = makeTone(
  "bg-[#eef2f6] dark:bg-[#243248]",
  "text-[#4a5a6e] dark:text-[#a8b8ce]",
  "border-[#cfdbe6] dark:border-[#3b4e6b]",
  "hover:border-[#7d96b3] dark:hover:border-[#7c94b8]"
);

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
  return ACTIVITY_COLOR_PALETTE[
    hashString(normalized) % ACTIVITY_COLOR_PALETTE.length
  ];
}

const SPORT_ICONS: Record<string, LucideIcon> = {
  siłka: Dumbbell,
  gym: Dumbbell,
  strength: Dumbbell,
  running: Footprints,
  bieganie: Footprints,
  jogging: Footprints,
  swimming: Waves,
  basen: Waves,
  pływanie: Waves,
  cycling: Bike,
  rower: Bike,
  football: CircleDot,
  yoga: Sun,
  joga: Sun,
  meditation: Wind,
  reading: BookOpen,
  hiking: Mountain,
  sick: Thermometer,
  chory: Thermometer,
};

export function getActivityMonogram(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.slice(0, 2) : "?";
}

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
  const Icon = SPORT_ICONS[name.toLowerCase().trim()];
  if (Icon) return <Icon aria-hidden="true" className={className} />;
  return (
    <span
      aria-hidden="true"
      className="text-[11px] font-bold leading-none tracking-tight select-none"
    >
      {getActivityMonogram(name)}
    </span>
  );
}
