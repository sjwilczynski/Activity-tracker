import { format } from "date-fns";
import { Flame } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { useAuth } from "../auth";
import { LogActivityWorkbench } from "../components/forms/AddActivityForm/LogActivityWorkbench";
import { Loading } from "../components/states/Loading";
import { WeeklyHeatmapCard } from "../components/visualization/WeeklyHeatmap";
import { SEMANTIC_TONES } from "../utils/activity-appearance";
import { cn } from "../utils/cn";
import { RecentLogSection } from "./RecentLogSection";
import { useWelcomeData } from "./useWelcomeData";
import { computeWelcomeMetrics, formatRelativeDay } from "./welcome-metrics";

const OnboardingCard = lazy(() =>
  import("../components/OnboardingCard").then((m) => ({
    default: m.OnboardingCard,
  }))
);

function WelcomeBody({ displayName }: { displayName?: string | null }) {
  const { categories, activities } = useWelcomeData();
  const [onboardingSkipped, setOnboardingSkipped] = useState(false);

  const metrics = useMemo(
    () => computeWelcomeMetrics(activities, categories),
    [activities, categories]
  );

  if (!onboardingSkipped && categories.length === 0) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Welcome{displayName ? `, ${displayName}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your activities and stay consistent
          </p>
        </header>
        <OnboardingCard onSkip={() => setOnboardingSkipped(true)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Welcome{displayName ? `, ${displayName}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {metrics.lastActivity
              ? `Last logged ${format(metrics.lastActivity.date, "EEE, MMM d")} (${formatRelativeDay(metrics.lastActivity.date)})`
              : "Track your activities and stay consistent"}
          </p>
        </div>

        {activities.length > 0 && (
          <dl
            aria-label="Activity summary"
            className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:items-center sm:gap-y-2 tabular-nums"
          >
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                Last 7 days
              </dt>
              <dd
                className={cn("text-xl font-bold", SEMANTIC_TONES.emerald.text)}
              >
                {metrics.stats.lastWeek}
                <span className="ml-1 text-xs font-medium text-muted-foreground">
                  active
                </span>
              </dd>
            </div>
            <div
              className="hidden h-8 w-px bg-border sm:block"
              aria-hidden="true"
            />
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                Weekly streak
              </dt>
              <dd
                className={cn(
                  "inline-flex items-center gap-1 text-xl font-bold",
                  SEMANTIC_TONES.amber.text
                )}
              >
                <Flame className="size-4" aria-hidden="true" />
                {metrics.stats.streakWeeks}w
              </dd>
            </div>
            <div
              className="hidden h-8 w-px bg-border sm:block"
              aria-hidden="true"
            />
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                Last 30 days
              </dt>
              <dd
                className={cn("text-xl font-bold", SEMANTIC_TONES.ocean.text)}
              >
                {metrics.stats.lastMonth}
              </dd>
            </div>
            <div
              className="hidden h-8 w-px bg-border sm:block"
              aria-hidden="true"
            />
            <div>
              <dt className="text-xs font-medium text-muted-foreground">
                All time
              </dt>
              <dd
                className={cn("text-xl font-bold", SEMANTIC_TONES.violet.text)}
              >
                {metrics.stats.total}
              </dd>
            </div>
          </dl>
        )}
      </header>

      <LogActivityWorkbench
        activities={activities}
        frequentActivities={metrics.frequentActivities}
        rolling14Days={metrics.rolling14Days}
        latestByDay={metrics.latestByDay}
        suggestedNextDate={metrics.suggestedNextDate}
        daysSinceLastLog={metrics.daysSinceLastLog}
      />

      {activities.length > 0 && (
        <WeeklyHeatmapCard buckets={metrics.heatmapBuckets} />
      )}

      <RecentLogSection
        recentActivities={metrics.recentActivities}
        totalCount={metrics.stats.total}
      />
    </div>
  );
}

export const Welcome = () => {
  const { user } = useAuth();

  return (
    <Suspense fallback={<Loading />}>
      <WelcomeBody displayName={user?.displayName} />
    </Suspense>
  );
};
