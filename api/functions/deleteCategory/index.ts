import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  requireRouteParam,
} from "../../http/defineHttpHandler";

export const deleteCategory = defineHttpHandler({
  name: "deleteCategory",
  methods: ["DELETE"],
  route: "categories/{categoryId}",
  handler: async ({ userId, request }) => {
    const categoryId = requireRouteParam(request, "categoryId");
    await database.deleteCategory(userId, categoryId);
    return { status: 204 };
  },
});
