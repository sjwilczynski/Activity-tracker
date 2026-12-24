import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  HttpBadRequestError,
} from "../../http/defineHttpHandler";
import { LIMITS } from "../../validation/constants";
import { validateActivityBatch } from "../../validation/validators";

export const addActivity = defineHttpHandler({
  name: "addActivity",
  methods: ["POST"],
  route: "activities",
  parseBody: validateActivityBatch,
  handler: async ({ userId, body }) => {
    const currentCount = await database.getActivityCount(userId);
    if (currentCount + body.length > LIMITS.MAX_ACTIVITIES_PER_USER) {
      throw new HttpBadRequestError(
        `Activity limit exceeded. Maximum ${LIMITS.MAX_ACTIVITIES_PER_USER} activities per user.`
      );
    }

    const created = await database.addActivities(userId, body);
    return { status: 200, jsonBody: created };
  },
});
