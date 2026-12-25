import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  requireRouteParam,
} from "../../http/defineHttpHandler";
import { validateActivityRecord } from "../../validation/validators";

export const editActivity = defineHttpHandler({
  name: "editActivity",
  methods: ["PUT"],
  route: "activities/{activityId}",
  parseBody: validateActivityRecord,
  handler: async ({ userId, request, body }) => {
    const activityId = requireRouteParam(request, "activityId");
    await database.editActivity(userId, activityId, body);
    return { status: 204 };
  },
});
