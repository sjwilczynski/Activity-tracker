import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";

export const getPreferences = defineHttpHandler({
  name: "getPreferences",
  methods: ["GET"],
  route: "preferences",
  handler: async ({ userId }) => {
    const preferences = await database.getPreferences(userId);
    return { status: 200, jsonBody: preferences };
  },
});
