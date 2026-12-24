import { auth } from "../firebase/firebase";

export const getUserId = async (
  token: string | null | undefined
): Promise<string> => {
  if (!token?.trim()) {
    throw new Error("Unauthorized");
  }
  try {
    const decodedToken = await auth.verifyIdToken(token);
    return decodedToken.uid;
  } catch {
    throw new Error("Unauthorized");
  }
};
