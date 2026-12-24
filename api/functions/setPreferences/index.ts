import { firebaseDB as database } from "../../database/firebaseDB";
import { defineHttpHandler } from "../../http/defineHttpHandler";
import { validatePreferences } from "../../validation/validators";

export const setPreferences = defineHttpHandler({
  name: "setPreferences",
  methods: ["PUT"],
  route: "preferences",
  parseBody: validatePreferences,
  handler: async ({ userId, body }) => {
    await database.setPreferences(userId, body);
    return { status: 200, body: "Preferences saved" };
  },
});
