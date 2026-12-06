import { Link } from "@tanstack/react-router";
import { format, subDays } from "date-fns";
import { Activity, Calendar, CalendarDays, Clock } from "lucide-react";
import { lazy, Suspense, useMemo, useState } from "react";
import { useAuth } from "../auth";
import { AddActivityForm } from "../components/forms/AddActivityForm/AddActivityForm";
import { AddWithDetailsDialog } from "../components/forms/AddActivityForm/AddWithDetailsDialog";
import { IntensityBadge } from "../components/IntensityBadge";
import { Loading } from "../components/states/Loading";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { WeeklyHeatmapCard } from "../components/visualization/WeeklyHeatmap";
import type { ActivityRecordWithId } from "../data";
import { getActivityColor } from "../utils/colors";
import { useWelcomeData } from "./useWelcomeData";

const OnboardingCard = lazy(() =>
  import("../components/OnboardingCard").then((m) => ({
    default: m.OnboardingCard,
  }))
);

const STAT_ICONS = [
  { icon: Activity, colorVar: "var(--color-chart-2)" },
  { icon: Calendar, colorVar: "var(--color-chart-3)" },
  { icon: CalendarDays, colorVar: "var(--color-chart-4)" },
  { icon: Clock, colorVar: "var(--color-chart-5)" },
] as const;

const RECENT_LIMIT = 5;

function isMoreRecent(
  candidate: ActivityRecordWithId,
  existing: ActivityRecordWithId
): boolean {
  const diff = candidate.date.getTime() - existing.date.getTime();
  return diff !== 0 ? diff > 0 : candidate.id > existing.id;
}

export function computeDashboardMetrics(
  allData: ActivityRecordWithId[] | undefined,
  now: Date = new Date()
) {
  if (!allData) {
    return {
      stats: null,
      recentActivities: [] as ActivityRecordWithId[],
      lastActivity: undefined as ActivityRecordWithId | undefined,
    };
  }

  const sevenDaysAgoMs = subDays(now, 7).getTime();
  const thirtyDaysAgoMs = subDays(now, 30).getTime();

  let lastWeek = 0;
  let lastMonth = 0;
  let lastActive: ActivityRecordWithId | undefined;
  const recent: ActivityRecordWithId[] = [];

  for (let i = 0; i < allData.length; i++) {
    const entry = allData[i];
    const ms = entry.date.getTime();

    if (entry.active) {
      if (ms >= sevenDaysAgoMs) lastWeek++;
      if (ms >= thirtyDaysAgoMs) lastMonth++;
      if (!lastActive || isMoreRecent(entry, lastActive)) {
        lastActive = entry;
      }
    }

    // Keep top 5 most recent entries (breaking same-day ties by newest key)
    // without copying or sorting the entire array.
    if (
      recent.length < RECENT_LIMIT ||
      isMoreRecent(entry, recent[recent.length - 1])
    ) {
      let insertAt = recent.length;
      while (insertAt > 0 && isMoreRecent(entry, recent[insertAt - 1])) {
        insertAt--;
      }
      recent.splice(insertAt, 0, entry);
      if (recent.length > RECENT_LIMIT) recent.pop();
    }
  }

  return {
    stats: {
      total: allData.length,
      lastWeek,
      lastMonth,
      last: lastActive,
    },
    recentActivities: recent,
    lastActivity: recent[0],
  };
}

function buildStatCards(
  stats: ReturnType<typeof computeDashboardMetrics>["stats"]
) {
  if (!stats) {
    return [
      { title: "Total Activities", value: "--", subtitle: "All time" },
      { title: "Last 7 Days", value: "--", subtitle: "Active activities" },
      { title: "Last 30 Days", value: "--", subtitle: "Active activities" },
      { title: "Last Activity", value: "--", subtitle: "-" },
    ];
  }
  return [
    {
      title: "Total Activities",
      value: String(stats.total),
      subtitle: "All time",
    },
    {
      title: "Last 7 Days",
      value: String(stats.lastWeek),
      subtitle: "Active activities",
    },
    {
      title: "Last 30 Days",
      value: String(stats.lastMonth),
      subtitle: "Active activities",
    },
    {
      title: "Last Activity",
      value: stats.last?.name ?? "None",
      subtitle: stats.last ? format(stats.last.date, "MMM d, yyyy") : "-",
      capitalize: true,
    },
  ];
}

export const Welcome = () => {
  const { user } = useAuth();
  const { categories, isCategoriesLoading, history } = useWelcomeData();
  const allData = history.data;
  const [onboardingSkipped, setOnboardingSkipped] = useState(false);

  const { stats, recentActivities, lastActivity } = useMemo(
    () => computeDashboardMetrics(allData),
    [allData]
  );

  const statCards = buildStatCards(stats);

  const showOnboarding =
    !onboardingSkipped && categories !== undefined && categories.length === 0;

  const header = (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary tabular-nums">
        {format(new Date(), "EEEE, MMM d")}
      </p>
      <h1 className="text-2xl sm:text-3xl font-bold heading-gradient mt-1">
        Welcome{user?.displayName ? `, ${user.displayName}` : ""}
      </h1>
      <p className="text-muted-foreground mt-1">
        Track your activities and stay healthy
      </p>
    </div>
  );

  if (isCategoriesLoading && !onboardingSkipped) {
    return (
      <div className="space-y-4 sm:space-y-6">
        {header}
        <Loading />
      </div>
    );
  }

  if (showOnboarding) {
    return (
      <div className="space-y-4 sm:space-y-6">
        {header}
        <Suspense fallback={<Loading />}>
          <OnboardingCard onSkip={() => setOnboardingSkipped(true)} />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {header}

      {history.isError && (
        <div role="alert" className="text-sm text-destructive">
          Activity statistics could not be loaded.{" "}
          <button className="underline" onClick={() => void history.refetch()}>
            Try again
          </button>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, i) => {
          const { icon: Icon, colorVar } = STAT_ICONS[i];
          return (
            <Card
              key={stat.title}
              className="bloom-hover border-l-[3px] py-4 gap-2 animate-fade-slide-up"
              style={{
                borderLeftColor: colorVar,
                animationDelay: `${i * 75}ms`,
              }}
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {stat.title}
                </CardTitle>
                <div
                  className="flex size-8 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${colorVar} 12%, transparent)`,
                    color: colorVar,
                  }}
                >
                  <Icon className="size-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-bold tabular-nums ${"capitalize" in stat && stat.capitalize ? "capitalize" : ""}`}
                  style={{ color: colorVar }}
                >
                  {stat.value}
                </div>
                <p className="text-xs text-muted-foreground">{stat.subtitle}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Weekly Activity Heatmap */}
      <WeeklyHeatmapCard />

      {/* Log Activity + Recent Activities */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Log Activity Card */}
        <Card>
          <CardHeader>
            <CardTitle>Log Activity</CardTitle>
            <CardDescription>Quickly log your latest activity</CardDescription>
            {!history.isLoading && (
              <CardAction>
                <AddWithDetailsDialog lastActivity={lastActivity} />
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            {history.isLoading ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Loading form...
              </p>
            ) : (
              <AddActivityForm lastActivity={lastActivity} />
            )}
          </CardContent>
        </Card>

        {/* Recent Activities Card */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Activities</CardTitle>
            <CardDescription>Your last 5 logged activities</CardDescription>
          </CardHeader>
          <CardContent>
            {history.isLoading ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Loading recent activities...
              </p>
            ) : recentActivities.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                No activities logged yet
              </p>
            ) : (
              <div className="space-y-2">
                {recentActivities.map((activity, i) => {
                  const color = getActivityColor(activity.name);
                  return (
                    <Link
                      to="/activity-list"
                      key={activity.id}
                      className="flex items-center justify-between p-3 rounded-lg border animate-fade-slide-up cursor-pointer hover:shadow-md hover:bg-secondary/50 dark:hover:bg-[#253550]/50 transition-all"
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <div
                          className="flex size-10 items-center justify-center rounded-full shrink-0"
                          style={{
                            backgroundColor: `${color}18`,
                            color,
                          }}
                        >
                          <Activity className="size-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium capitalize truncate">
                              {activity.name}
                            </p>
                            {activity.intensity && (
                              <IntensityBadge intensity={activity.intensity} />
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>{format(activity.date, "MMM d, yyyy")}</span>
                            {activity.timeSpent && (
                              <span>• {activity.timeSpent} min</span>
                            )}
                          </div>
                          {activity.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                              {activity.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
