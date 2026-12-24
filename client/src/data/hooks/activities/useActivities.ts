import { useIsFetching, useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useAuthContext } from "../../../auth";
import { apiFetch, type GetAuthToken } from "../../apiClient";
import {
  exportApiPath,
  getActivitiesQueryId,
} from "../../react-query-config/query-constants";

export const useActivities = () => {
  const { activitiesQuery } = getRouteApi("/_authenticated").useRouteContext();
  return useQuery(activitiesQuery);
};

export async function exportUserData(
  getAuthToken: GetAuthToken
): Promise<string> {
  const response = await apiFetch(getAuthToken, exportApiPath, {
    method: "GET",
  });
  const data = await response.json();
  return JSON.stringify(data, null, 2);
}

export const useExportUserData = () => {
  const { getIdToken } = useAuthContext();
  const getAuthToken: GetAuthToken =
    getIdToken ??
    (() => Promise.reject(new Error("No function to fetch the auth token")));

  return () => exportUserData(getAuthToken);
};

export const useIsFetchingActivities = () => {
  return useIsFetching({ queryKey: [...getActivitiesQueryId] }) > 0;
};
