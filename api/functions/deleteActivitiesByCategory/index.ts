import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { validateDeleteByCategoryBody } from "../../validation/validators";

export const deleteActivitiesByCategory = defineHttpHandler({
  name: "deleteActivitiesByCategory",
  methods: ["POST"],
  route: "activities/delete-by-category",
  parseBody: validateDeleteByCategoryBody,
  handler: async ({ userId, body }) => {
    const count = await database.deleteActivitiesByCategory(
      userId,
      body.categoryId
    );
    return { status: 200, jsonBody: { deleted: count } };
  },
});
