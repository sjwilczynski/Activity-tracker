import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { validateRenameBody } from "../../validation/validators";

export const renameActivities = defineHttpHandler({
  name: "renameActivities",
  methods: ["POST"],
  route: "activities/rename",
  parseBody: validateRenameBody,
  handler: async ({ userId, body }) => {
    const count = await database.bulkRenameActivities(
      userId,
      body.oldName,
      body.newName,
      body
    );
    return { status: 200, jsonBody: { updated: count } };
  },
});
