import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  HttpBadRequestError,
} from "../../http/defineHttpHandler";
import { mapToList } from "../../utils/mapToList";
import { LIMITS } from "../../validation/constants";

function parseLimitQuery(rawLimit: string | null): number | undefined {
  if (rawLimit === null || rawLimit === "") return undefined;
  if (!/^[1-9]\d*$/.test(rawLimit)) {
    throw new HttpBadRequestError("limit must be a positive integer");
  }
  const parsed = Number(rawLimit);
  if (!Number.isSafeInteger(parsed)) {
    throw new HttpBadRequestError("limit must be a positive integer");
  }
  return Math.min(parsed, LIMITS.MAX_ACTIVITIES_PER_USER);
}

export const getActivities = defineHttpHandler({
  name: "getActivities",
  methods: ["GET"],
  route: "activities",
  handler: async ({ userId, request }) => {
    const limit = parseLimitQuery(request.query.get("limit"));
    const enrichedActivityMap =
      (await database.getActivities(userId, limit)) ?? {};
    return { status: 200, jsonBody: mapToList(enrichedActivityMap) };
  },
});
