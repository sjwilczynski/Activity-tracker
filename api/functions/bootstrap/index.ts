import { app, type HttpRequest, type HttpResponseInit } from "@azure/functions";
import { getUserId } from "../../authorization/firebaseAuthorization";
import { firebaseDB as database } from "../../database/firebaseDB";
import { mapToList } from "../../utils/mapToList";

export async function bootstrap(
  request: HttpRequest
): Promise<HttpResponseInit> {
  const idToken = request.headers.get("x-auth-token");
  let userId: string;
  try {
    userId = await getUserId(idToken);
  } catch {
    return { status: 401, body: "Unauthorized" };
  }

  try {
    const userData = await database.getUserData(userId);
    return {
      status: 200,
      jsonBody: {
        activities: mapToList(userData.activities),
        categories: mapToList(userData.categories),
        preferences: userData.preferences,
      },
    };
  } catch (err) {
    console.error("bootstrap error:", err);
    return { status: 500, body: "Internal server error" };
  }
}

app.http("bootstrap", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "bootstrap",
  handler: bootstrap,
});
