// Who is signed in to the admin app, behind an interface so components and
// tests never touch the Firebase SDK. The real one is firebaseSession() in firebase.ts.

/** The signed-in Firebase user, as far as the admin app needs to know. */
export interface SignedInUser {
  uid: string;
  email: string | null;
  /** The `admin` custom claim. False when the claim is missing or unreadable (fail closed). */
  isAdmin: boolean;
}

export interface Session {
  /** Calls cb with the current user (null when signed out) once known, then on every change. Returns an unsubscribe. */
  onChange(cb: (user: SignedInUser | null) => void): () => void;
  /** Signs in with email and password. Rejects with a user-facing message. */
  signIn(email: string, password: string): Promise<SignedInUser>;
  signOut(): Promise<void>;
  /** Sends the Firebase password reset email. Rejects with a user-facing message. */
  sendPasswordResetEmail(email: string): Promise<void>;
  /** A fresh ID token for the API, or null when signed out. */
  idToken(): Promise<string | null>;
}
