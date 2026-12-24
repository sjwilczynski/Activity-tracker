import { firebaseDB as database } from "../../database/firebaseDB";
import {
  defineHttpHandler,
  requireRouteParam,
} from "../../http/defineHttpHandler";
import { validateCategory } from "../../validation/validators";

export const editCategory = defineHttpHandler({
  name: "editCategory",
  methods: ["PUT"],
  route: "categories/{categoryId}",
  parseBody: (raw) =>
    validateCategory(raw, { preserveActivityNameIdentities: true }),
  handler: async ({ userId, request, body }) => {
    const categoryId = requireRouteParam(request, "categoryId");
    await database.editCategory(userId, categoryId, body);
    return { status: 204 };
  },
});
