import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";

export const deleteCategories = defineHttpHandler({
  name: "deleteCategories",
  methods: ["DELETE"],
  route: "categories",
  handler: async ({ userId }) => {
    await database.deleteAllCategories(userId);
    return { status: 204 };
  },
});
