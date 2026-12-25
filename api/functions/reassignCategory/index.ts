import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { validateReassignCategoryBody } from "../../validation/validators";

export const reassignCategory = defineHttpHandler({
  name: "reassignCategory",
  methods: ["POST"],
  route: "activities/reassign-category",
  parseBody: validateReassignCategoryBody,
  handler: async ({ userId, body }) => {
    await database.bulkReassignCategory(
      userId,
      body.fromCategoryId,
      body.toCategoryId
    );
    return { status: 200, jsonBody: { ok: true } };
  },
});
