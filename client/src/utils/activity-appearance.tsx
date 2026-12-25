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
