import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  HttpBadRequestError,
} from "../../http/defineHttpHandler";
import { DEFAULT_PREFERENCES } from "../../utils/types";
import { LIMITS } from "../../validation/constants";
import { validateImportData } from "../../validation/validators";

export const importData = defineHttpHandler({
  name: "importData",
  methods: ["POST"],
  route: "import",
  parseBody: validateImportData,
  handler: async ({ userId, body }) => {
    const { activities, categories, preferences } = body;

    const activityCount = Object.keys(activities).length;
    const categoryCount = Object.keys(categories).length;
    if (activityCount > LIMITS.MAX_ACTIVITIES_PER_USER) {
      throw new HttpBadRequestError(
        `Too many activities: ${activityCount} exceeds limit of ${LIMITS.MAX_ACTIVITIES_PER_USER}`
      );
    }
    if (categoryCount > LIMITS.MAX_CATEGORIES_PER_USER) {
      throw new HttpBadRequestError(
        `Too many categories: ${categoryCount} exceeds limit of ${LIMITS.MAX_CATEGORIES_PER_USER}`
      );
    }

    await database.setUserData(userId, {
      activities,
      categories,
      preferences: preferences ?? DEFAULT_PREFERENCES,
    });
    return { status: 200, body: "Successfully imported" };
  },
});
