// The Firebase client SDK for the admin app. Only this file imports firebase/*;
// components get a Session.
import { initializeApp } from 'firebase/app';
import {
  type User,
  connectAuthEmulator,
  getAuth,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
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

async function signedInUser(user: User): Promise<SignedInUser> {
  let isAdmin = false;
  try {
    const { claims } = await user.getIdTokenResult();
    isAdmin = claims['admin'] === true;
  } catch (error) {
    console.error('Failed to resolve admin claims; treating user as non-admin:', error);
  }
  return { uid: user.uid, email: user.email, isAdmin };
}

/** The real Session: email/password sign-in against Firebase Auth. */
export function firebaseSession(): Session {
  const auth = getAuth(initializeApp(firebaseConfig));
  // In local dev, point Auth at the emulator unless explicitly opted into
  // production (VITE_USE_PRODUCTION). Production builds skip this entirely.
  if (import.meta.env.DEV && !import.meta.env.VITE_USE_PRODUCTION) {
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  }

  return {
    onChange: (cb) => {
      // Claims resolve asynchronously; only the latest auth change may report.
      // onIdTokenChanged re-emits on token refresh, keeping claims current.
      let latest = 0;
      return onIdTokenChanged(
        auth,
        (user) => {
          const seq = ++latest;
          if (!user) {
            cb(null);
            return;
          }
          void signedInUser(user).then((signedIn) => seq === latest && cb(signedIn));
        },
        (error) => console.error('Auth ID token listener error:', error),
      );
    },
    signIn: async (email, password) => {
      try {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        return await signedInUser(credential.user);
      } catch (error) {
        throw translateAuthError(error, 'signIn');
      }
    },
    signOut: async () => {
      try {
        await signOut(auth);
      } catch (error) {
        console.error('Sign out failed:', error);
        throw new Error(
          'Failed to sign out. Please try closing your browser and signing in again.',
          { cause: error },
        );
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
    idToken: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
  };
}
