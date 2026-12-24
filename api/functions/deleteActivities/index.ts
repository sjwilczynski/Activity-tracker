import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";

export const deleteActivities = defineHttpHandler({
  name: "deleteActivities",
  methods: ["DELETE"],
  route: "activities",
  handler: async ({ userId }) => {
    await database.deleteAllActivities(userId);
    return { status: 204 };
  },
});
