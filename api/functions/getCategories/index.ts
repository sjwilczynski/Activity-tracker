import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { mapToList } from "../../utils/mapToList";

export const getCategories = defineHttpHandler({
  name: "getCategories",
  methods: ["GET"],
  route: "categories",
  handler: async ({ userId }) => {
    const categoriesMap = (await database.getCategories(userId)) ?? {};
    return { status: 200, jsonBody: mapToList(categoriesMap) };
  },
});
