import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  HttpBadRequestError,
} from "../../http/defineHttpHandler";
import { LIMITS } from "../../validation/constants";
import { validateCategory } from "../../validation/validators";

export const addCategory = defineHttpHandler({
  name: "addCategory",
  methods: ["POST"],
  route: "categories",
  parseBody: validateCategory,
  handler: async ({ userId, body }) => {
    const currentCount = await database.getCategoryCount(userId);
    if (currentCount >= LIMITS.MAX_CATEGORIES_PER_USER) {
      throw new HttpBadRequestError(
        `Category limit exceeded. Maximum ${LIMITS.MAX_CATEGORIES_PER_USER} categories per user.`
      );
    }

    await database.addCategory(userId, body);
    return { status: 200, body: "Successfully added" };
  },
});
