import { beforeEach, describe, expect, it, vi } from "vitest";

const firebase = vi.hoisted(() => {
  const auth = { name: "mock-auth" };
  return {
    app: { name: "[DEFAULT]" },
    auth,
    GoogleAuthProvider: class {},
    indexedDBLocalPersistence: { type: "INDEXEDDB" },
    browserLocalPersistence: { type: "LOCAL" },
    browserSessionPersistence: { type: "SESSION" },
    browserPopupRedirectResolver: { type: "RESOLVER" },
    initializeAuth: vi.fn<
      (app: unknown, deps: Record<string, unknown>) => typeof auth
    >(() => auth),
    signInWithPopup: vi.fn(async () => ({})),
  };
});

vi.mock("firebase/app", () => ({ initializeApp: () => firebase.app }));
vi.mock("firebase/auth", () => ({
  ...firebase,
  createUserWithEmailAndPassword: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));

describe("authService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("defers popupRedirectResolver from startup initialization to signInWithGoogle", async () => {
    const { authService } = await import("./authService");

    expect(firebase.initializeAuth).toHaveBeenCalledWith(firebase.app, {
      persistence: [
        firebase.indexedDBLocalPersistence,
        firebase.browserLocalPersistence,
        firebase.browserSessionPersistence,
      ],
    });
    expect(firebase.initializeAuth.mock.calls[0]?.[1]).not.toHaveProperty(
      "popupRedirectResolver"
    );

    await authService.signInWithGoogle();

    expect(firebase.signInWithPopup).toHaveBeenCalledWith(
      firebase.auth,
      expect.any(firebase.GoogleAuthProvider),
      firebase.browserPopupRedirectResolver
    );
  });
});
