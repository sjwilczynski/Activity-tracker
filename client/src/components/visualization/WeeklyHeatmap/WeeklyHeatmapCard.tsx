import { useMemo } from "react";
import type { WeeklyBucket } from "./weekly-heatmap-data";
import { WeeklyHeatmap } from "./WeeklyHeatmap";

export function WeeklyHeatmapCard({ buckets }: { buckets: WeeklyBucket[] }) {
  const activeInYear = useMemo(
    () => buckets.reduce((sum, bucket) => sum + bucket.count, 0),
    [buckets]
  );

  return (
    <section aria-labelledby="weekly-heatmap-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="weekly-heatmap-heading"
            className="text-base font-semibold text-foreground"
          >
            Weekly Activity Heatmap
          </h2>
          <p className="text-xs text-muted-foreground">
            Each square is one week over the last 52 weeks · counts active
            activities only
          </p>
        </div>
        <p className="text-xs font-semibold text-primary tabular-nums">
          {activeInYear} active {activeInYear === 1 ? "entry" : "entries"} in
          the past year
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <WeeklyHeatmap buckets={buckets} showFooter />
      </div>
    </section>
  );
}
