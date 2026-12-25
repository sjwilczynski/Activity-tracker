import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { ArrowRight, CalendarDays } from "lucide-react";
import { IntensityBadge } from "../../components/IntensityBadge";
import type { ActivityRecordWithId } from "../../data";
import { getActivityGlyph } from "../../utils/activity-appearance";
import { cn } from "../../utils/cn";
import { getActivityColorToken } from "../../utils/colors";
import { formatRelativeDay } from "./welcome-metrics";

type Props = {
  recentActivities: ActivityRecordWithId[];
  totalCount: number;
};

export function RecentLogSection({ recentActivities, totalCount }: Props) {
  return (
    <section aria-labelledby="recent-log-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="recent-log-heading"
          className="text-base font-semibold text-foreground"
        >
          Recent log
        </h2>
        {totalCount > 0 && (
          <Link
            to="/activity-list"
            className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            View full history ({totalCount})
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      {recentActivities.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-8 text-center text-sm text-muted-foreground">
          No activities logged yet. Use the form above to record your first
          activity.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {recentActivities.map((activity) => {
            const token = getActivityColorToken(activity.name, activity.active);
            const hasExtra = Boolean(
              activity.intensity ||
              activity.timeSpent !== undefined ||
              activity.description
            );

            return (
              <li key={activity.id}>
                <Link
                  to="/activity-list"
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-2.5 transition-colors hover:border-primary/60 hover:bg-secondary/35",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activity.active
                      ? "border-border"
                      : "border-border/75 bg-card/85"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                        token.chipBg,
                        token.text,
                        token.border
                      )}
                    >
                      {getActivityGlyph(
                        activity.name,
                        activity.active,
                        "size-4"
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "truncate font-semibold",
                            activity.active
                              ? "text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {activity.name}
                        </span>
                        {activity.intensity && (
                          <IntensityBadge intensity={activity.intensity} />
                        )}
                        {activity.timeSpent !== undefined && (
                          <span className="text-xs font-medium text-muted-foreground tabular-nums">
                            {activity.timeSpent} min
                          </span>
                        )}
                      </div>
                      {activity.description ? (
                        <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
                          {activity.description}
                        </p>
                      ) : !hasExtra ? (
                        <p className="text-xs text-muted-foreground">
                          {activity.active ? "Active" : "Rest / inactive"}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                      <CalendarDays
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      {format(activity.date, "EEE, MMM d")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatRelativeDay(activity.date)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
