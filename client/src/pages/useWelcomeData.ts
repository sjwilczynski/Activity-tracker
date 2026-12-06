import { useQueries } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

const throwWhenEmpty = (_error: unknown, query: { state: { data: unknown } }) =>
  query.state.data === undefined;

export function useWelcomeData() {
  const context = getRouteApi("/_authenticated/welcome").useRouteContext();
  const [categories, activities] = useQueries({
    queries: [
      { ...context.categoriesQuery, throwOnError: throwWhenEmpty },
      { ...context.activitiesQuery, throwOnError: throwWhenEmpty },
    ],
  });

  if (categories.data === undefined || activities.data === undefined) {
    return { isPending: true as const };
  }

  return {
    isPending: false as const,
    categories: categories.data,
    activities: activities.data,
  };
}
