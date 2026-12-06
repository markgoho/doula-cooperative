// Who is signed in to the members app, behind an interface so components and
// tests never touch the Firebase SDK. The real one is firebaseSession() in firebase.ts.

/** The signed-in Firebase user, as far as the members app needs to know. */
export interface SignedInUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  /** Set for accounts created at Stripe checkout (the customer's name). */
  displayName?: string | null;
}

export interface Session {
  /**
   * Calls cb with the current user (null when signed out) once known, then on
   * every change, including ID token refreshes (so emailVerified stays current).
   * Returns an unsubscribe.
   */
  onChange(cb: (user: SignedInUser | null) => void): () => void;
  /** Signs in with email and password. Rejects with a user-facing message. */
  signIn(email: string, password: string): Promise<SignedInUser>;
  /** Signs out. Rejects with a user-facing message. */
  signOut(): Promise<void>;
  /** An ID token for the API (forceRefresh picks up new role claims), or null when signed out. */
  idToken(forceRefresh?: boolean): Promise<string | null>;
  /** Reloads the user and refreshes the token so listeners see e.g. a new emailVerified. */
  reloadUser(): Promise<void>;
  /** Re-sends the verification email to the signed-in user. Rejects with a user-facing message. */
  resendEmailVerification(): Promise<void>;
  /** Sends the Firebase password reset email. Rejects with a user-facing message. */
  sendPasswordResetEmail(email: string): Promise<void>;
  /** Sends a verification link to newEmail; the change applies once it's clicked. */
  verifyBeforeUpdateEmail(newEmail: string): Promise<void>;
  /** Applies an emailed action code (verify email, recover email). */
  applyActionCode(code: string): Promise<void>;
  /** The email an action code concerns (e.g. the restored one for recoverEmail), when it has one. */
  checkActionCodeEmail(code: string): Promise<string | undefined>;
  /** Verifies a password reset code; resolves to the account's email. */
  verifyPasswordResetCode(code: string): Promise<string>;
  confirmPasswordReset(code: string, newPassword: string): Promise<void>;
}
