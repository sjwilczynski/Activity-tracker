import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";

function isAuthError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return status === 401 || status === 403;
}

export function useWelcomeData() {
  const context = getRouteApi("/_authenticated/welcome").useRouteContext();
  const categories = useQuery({
    ...context.categoriesQuery,
    throwOnError: isAuthError,
  });
  const history = useQuery({
    ...context.activitiesQuery,
    throwOnError: isAuthError,
  });
  return {
    categories: categories.data,
    isCategoriesLoading: categories.isLoading,
    history,
  };
}
