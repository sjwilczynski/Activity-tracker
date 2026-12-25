import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  HttpBadRequestError,
} from "../../http/defineHttpHandler";
import {
  validateAddActivityNameBody,
  validateCategoryId,
} from "../../validation/validators";

export const addActivityNameToCategory = defineHttpHandler({
  name: "addActivityNameToCategory",
  methods: ["POST"],
  route: "categories/{categoryId}/activity-names",
  parseBody: validateAddActivityNameBody,
  handler: async ({ userId, request, body }) => {
    const categoryId = request.params.categoryId;
    const categoryIdValidation = validateCategoryId(categoryId);
    if (!categoryIdValidation.valid) {
      throw new HttpBadRequestError(categoryIdValidation.error);
    }

    await database.addActivityNameToCategory(
      userId,
      categoryId!,
      body.activityName
    );
    return { status: 200, body: "Activity name added to category" };
  },
});
