import { initializeApp } from "firebase/app";
import {
  type User as FirebaseUser,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import type { User } from "./AuthContext";
import config from "./firebaseConfig.json";
import type { AuthAdapter } from "./types";

const app = initializeApp(config);
const SESSION_HINT_KEY = "activity-tracker:session-hint";

type AuthStateCallback = (user: User | null) => void;

class AuthService implements AuthAdapter {
  // Omit popupRedirectResolver during startup so mobile and Safari browsers do
  // not block waitForAuth() by preloading apis.google.com and __/auth/iframe.
  // Pass browserPopupRedirectResolver directly to signInWithPopup() on demand.
  private auth = initializeAuth(app, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
    ],
  });
  private currentUser: FirebaseUser | null = null;
  private authInitialized = false;
  private authInitPromise: Promise<void>;
  private authInitResolve!: () => void;
  private subscribers: Set<AuthStateCallback> = new Set();

  constructor() {
    this.authInitPromise = new Promise((resolve) => {
      this.authInitResolve = resolve;
    });

    onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user;
      this.syncSessionHint(user !== null);
      if (!this.authInitialized) {
        this.authInitialized = true;
        this.authInitResolve();
      }
      // Notify subscribers
      const userData = user ? this.mapUser(user) : null;
      this.subscribers.forEach((callback) => callback(userData));
    });
  }

  private syncSessionHint(signedIn: boolean): void {
    try {
      if (typeof localStorage === "undefined") return;
      if (signedIn) {
        localStorage.setItem(SESSION_HINT_KEY, "1");
      } else {
        localStorage.removeItem(SESSION_HINT_KEY);
      }
    } catch {
      // Ignore storage errors; the hint only affects startup chunk preloading.
    }
  }

  hasSessionHint(): boolean {
    if (this.authInitialized) {
      return this.currentUser !== null;
    }
    try {
      return (
        typeof localStorage !== "undefined" &&
        localStorage.getItem(SESSION_HINT_KEY) === "1"
      );
    } catch {
      return false;
    }
  }

  private mapUser(user: FirebaseUser): User {
    const { displayName, email, photoURL, uid } = user;
    return { displayName, email, photoURL, uid };
  }

  isSignedIn(): boolean {
    return this.currentUser !== null;
  }

  getUser(): User | null {
    return this.currentUser ? this.mapUser(this.currentUser) : null;
  }

  async getIdToken(): Promise<string> {
    if (!this.currentUser) {
      throw new Error("Not authenticated");
    }
    return this.currentUser.getIdToken();
  }

  async waitForAuth(): Promise<void> {
    return this.authInitPromise;
  }

  async signOut(): Promise<void> {
    return signOut(this.auth);
  }

  async signInWithGoogle(): Promise<void> {
    await signInWithPopup(
      this.auth,
      new GoogleAuthProvider(),
      browserPopupRedirectResolver
    );
  }

  async signInWithEmail(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email, password);
  }

  async signUp(email: string, password: string): Promise<void> {
    await createUserWithEmailAndPassword(this.auth, email, password);
  }

  onAuthStateChanged(callback: AuthStateCallback): () => void {
    this.subscribers.add(callback);
    // Immediately call with current state if auth is initialized
    if (this.authInitialized) {
      const userData = this.currentUser ? this.mapUser(this.currentUser) : null;
      callback(userData);
    }
    // Return unsubscribe function
    return () => {
      this.subscribers.delete(callback);
    };
  }
}

// Export singleton instance
export const authService = new AuthService();
