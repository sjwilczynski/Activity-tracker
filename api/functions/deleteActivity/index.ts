import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  requireRouteParam,
} from "../../http/defineHttpHandler";

export const deleteActivity = defineHttpHandler({
  name: "deleteActivity",
  methods: ["DELETE"],
  route: "activities/{activityId}",
  handler: async ({ userId, request }) => {
    const activityId = requireRouteParam(request, "activityId");
    await database.deleteActivity(userId, activityId);
    return { status: 204 };
  },
});
