import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { mapToList } from "../../utils/mapToList";

export const bootstrap = defineHttpHandler({
  name: "bootstrap",
  methods: ["GET"],
  route: "bootstrap",
  handler: async ({ userId }) => {
    const userData = await database.getUserData(userId);
    return {
      status: 200,
      jsonBody: {
        activities: mapToList(userData.activities),
        categories: mapToList(userData.categories),
        preferences: userData.preferences,
      },
    };
  },
});
