import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { validateAssignCategoryBody } from "../../validation/validators";

export const assignCategory = defineHttpHandler({
  name: "assignCategory",
  methods: ["POST"],
  route: "activities/assign-category",
  parseBody: validateAssignCategoryBody,
  handler: async ({ userId, body }) => {
    await database.bulkAssignCategory(
      userId,
      body.activityName,
      body.categoryId
    );
    return { status: 200, jsonBody: { ok: true } };
  },
});
