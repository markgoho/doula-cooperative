// The Firebase client SDK for the members app. Only this file imports firebase/*;
// components get a Session.
import { initializeApp } from 'firebase/app';
import {
  type User,
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  connectAuthEmulator,
  getAuth,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  verifyBeforeUpdateEmail,
  verifyPasswordResetCode,
} from 'firebase/auth';
import type { Session, SignedInUser } from './session/session';
import { translateAuthError } from './session/translate-auth-error';

const firebaseConfig = {
  apiKey: 'AIzaSyBuYxpvwYc3ZVn5OSYtJe88XnL8x5HSuDI',
  authDomain: 'doula-cooperative.firebaseapp.com',
  projectId: 'doula-cooperative',
  storageBucket: 'doula-cooperative.firebasestorage.app',
  messagingSenderId: '577630356653',
  appId: '1:577630356653:web:9425c7a726ad13f051f224',
};

function signedInUser(user: User): SignedInUser {
  return {
    uid: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    displayName: user.displayName,
  };
}

function errorCode(error: unknown): string | undefined {
  return (error as { code?: string }).code;
}

/** Token or user gone server-side: the listener will report the signed-out state. */
function isExpiredSessionError(error: unknown): boolean {
  const code = errorCode(error);
  return code === 'auth/user-token-expired' || code === 'auth/user-disabled';
}

/** The real Session: email/password accounts in Firebase Auth. */
export function firebaseSession(): Session {
  const auth = getAuth(initializeApp(firebaseConfig));
  // In local dev, point Auth at the emulator unless explicitly opted into
  // production (VITE_USE_PRODUCTION). Production builds skip this entirely.
  if (import.meta.env.DEV && !import.meta.env.VITE_USE_PRODUCTION) {
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  }

  function currentUserOrThrow(message: string): User {
    if (!auth.currentUser) throw new Error(message);
    return auth.currentUser;
  }

  return {
    onChange: (cb) =>
      // onIdTokenChanged re-emits on token refresh, keeping emailVerified current.
      onIdTokenChanged(
        auth,
        (user) => cb(user ? signedInUser(user) : null),
        (error) => console.error('Auth ID token listener error:', error),
      ),
    signIn: async (email, password) => {
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        return signedInUser(credential.user);
      } catch (error) {
        throw translateAuthError(error, 'signIn');
      }
    },
    signOut: async () => {
      try {
        await signOut(auth);
      } catch (error) {
        console.error('Sign out failed:', { uid: auth.currentUser?.uid, error });
        throw new Error(
          'Failed to sign out. Please try closing your browser and signing in again.',
          { cause: error },
        );
      }
    },
    idToken: async (forceRefresh = false) =>
      auth.currentUser ? auth.currentUser.getIdToken(forceRefresh) : null,
    reloadUser: async () => {
      const current = auth.currentUser;
      if (!current) return;
      try {
        await current.reload();
        // Force a token refresh so onIdTokenChanged listeners re-emit.
        await current.getIdToken(true);
      } catch (error) {
        if (isExpiredSessionError(error)) {
          console.warn('User session expired after auth state change', {
            uid: current.uid,
            code: errorCode(error),
          });
          return;
        }
        console.error('Error reloading user:', error);
        throw new Error('Failed to reload user data.', { cause: error });
      }
    },
    resendEmailVerification: async () => {
      const user = currentUserOrThrow('No authenticated user');
      try {
        await sendEmailVerification(user, {
          url: `${globalThis.location.origin}/membership`,
          handleCodeInApp: true,
        });
      } catch (error) {
        throw translateAuthError(error, 'resendEmailVerification', { uid: user.uid });
      }
    },
    sendPasswordResetEmail: async (email) => {
      try {
        await sendPasswordResetEmail(auth, email, {
          url: `${globalThis.location.origin}/auth-actions?mode=resetPassword`,
          handleCodeInApp: true,
        });
      } catch (error) {
        throw translateAuthError(error, 'sendPasswordResetEmail', { email });
      }
    },
    verifyBeforeUpdateEmail: async (newEmail) => {
      const user = currentUserOrThrow('You must be signed in to change your email.');
      try {
        await verifyBeforeUpdateEmail(user, newEmail, {
          url: `${globalThis.location.origin}/auth-actions`,
          handleCodeInApp: true,
        });
      } catch (error) {
        throw translateAuthError(error, 'verifyBeforeUpdateEmail', { uid: user.uid, newEmail });
      }
    },
    applyActionCode: async (code) => {
      try {
        await applyActionCode(auth, code);
      } catch (error) {
        throw translateAuthError(error, 'applyActionCode');
      }
    },
    checkActionCodeEmail: async (code) => {
      try {
        const info = await checkActionCode(auth, code);
        return info.data.email ?? undefined;
      } catch (error) {
        throw translateAuthError(error, 'checkActionCode');
      }
    },
    verifyPasswordResetCode: async (code) => {
      try {
        return await verifyPasswordResetCode(auth, code);
      } catch (error) {
        throw translateAuthError(error, 'verifyPasswordResetCode');
      }
    },
    confirmPasswordReset: async (code, newPassword) => {
      try {
        await confirmPasswordReset(auth, code, newPassword);
      } catch (error) {
        throw translateAuthError(error, 'confirmPasswordReset');
      }
    },
  };
}
