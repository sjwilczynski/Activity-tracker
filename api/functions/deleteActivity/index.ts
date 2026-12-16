import { app, type HttpRequest, type HttpResponseInit } from "@azure/functions";
import { getUserId } from "../../authorization/firebaseAuthorization";
import {
  ActivityNotFoundError,
  firebaseDB as database,
} from "../../database/firebaseDB";

export async function deleteActivity(
  request: HttpRequest
): Promise<HttpResponseInit> {
  const idToken = request.headers.get("x-auth-token");
  let userId: string;
  try {
    userId = await getUserId(idToken);
  } catch (err) {
    return { status: 401, body: (err as Error).message };
  }

  const activityId = request.params.activityId;

  if (!activityId) {
    return { status: 400, body: "Missing activityId route parameter." };
  }

  try {
    await database.deleteActivity(userId, activityId);
    return { status: 204 };
  } catch (err) {
    if (err instanceof ActivityNotFoundError) {
      return { status: 404, body: err.message };
    }
    console.error("deleteActivity error:", err);
    return { status: 500, body: "Internal server error" };
  }
}

app.http("deleteActivity", {
  methods: ["DELETE"],
  authLevel: "anonymous",
  route: "activities/{activityId}",
  handler: deleteActivity,
});
