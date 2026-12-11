import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const firebaseState = vi.hoisted(() => ({
  callback: null as ((user: unknown) => void) | null,
}));

vi.mock("firebase/app", () => ({
  initializeApp: vi.fn(() => ({})),
}));

vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => ({})),
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    firebaseState.callback = cb;
    return () => {};
  }),
  signOut: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
}));

const SESSION_HINT_KEY = "activity-tracker:session-hint";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe("authService session hint", () => {
  beforeEach(() => {
    vi.resetModules();
    firebaseState.callback = null;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads the persisted hint before auth initializes and syncs it on auth state changes", async () => {
    const storage = createMemoryStorage({ [SESSION_HINT_KEY]: "1" });
    vi.stubGlobal("localStorage", storage);

    const { authService } = await import("./authService");
    expect(authService.hasSessionHint()).toBe(true);

    firebaseState.callback?.(null);
    expect(authService.hasSessionHint()).toBe(false);
    expect(storage.getItem(SESSION_HINT_KEY)).toBeNull();

    firebaseState.callback?.({
      uid: "alice",
      displayName: "Alice",
      email: "alice@example.test",
      photoURL: null,
    });
    expect(authService.hasSessionHint()).toBe(true);
    expect(storage.getItem(SESSION_HINT_KEY)).toBe("1");
  });

  it("returns false and does not throw when localStorage is unavailable", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    });

    const { authService } = await import("./authService");
    expect(authService.hasSessionHint()).toBe(false);
    expect(() =>
      firebaseState.callback?.({
        uid: "alice",
        displayName: "Alice",
        email: "alice@example.test",
        photoURL: null,
      })
    ).not.toThrow();
    expect(authService.hasSessionHint()).toBe(true);
  });
});
