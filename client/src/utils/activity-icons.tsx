import { getActivityGlyph } from "./activity-appearance";

export function getActivityIcon(name: string, active = true): React.ReactNode {
  return getActivityGlyph(name, active, "size-4");
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
