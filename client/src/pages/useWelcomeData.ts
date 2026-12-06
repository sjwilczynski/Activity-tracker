import { useSuspenseQueries } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

export function useWelcomeData() {
  const context = getRouteApi("/_authenticated/welcome").useRouteContext();
  const [{ data: categories }, { data: activities }] = useSuspenseQueries({
    queries: [context.categoriesQuery, context.activitiesQuery],
  });
  return { categories, activities };
}
