import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";

export const exportData = defineHttpHandler({
  name: "exportData",
  methods: ["GET"],
  route: "export",
  rateLimit: true,
  handler: async ({ userId }) => {
    const userData = await database.getUserData(userId);
    return { status: 200, jsonBody: userData };
  },
});
