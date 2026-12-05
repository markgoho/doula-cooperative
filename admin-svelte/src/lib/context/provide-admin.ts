import { setContext } from 'svelte';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { httpRequest } from '../api/http-request';
import { firebaseSession } from '../firebase';
import { ADMIN_CONTEXT_KEY, type AdminContext } from './admin-context';

/** Builds the real Session and Request and puts them in context for descendants. */
export function provideAdmin(): AdminContext {
  const session = firebaseSession();
  const onUnauthorized = () => {
    // Token invalid or revoked: sign out and send to /sign-in.
    session
      .signOut()
      .catch((error: unknown) => console.error('Sign out after 401 failed:', error))
      .finally(() => void goto(resolve('/(auth)/sign-in')));
  };
  const admin: AdminContext = {
    session,
    request: httpRequest(fetch, () => session.idToken(), onUnauthorized),
  };
  setContext(ADMIN_CONTEXT_KEY, admin);
  return admin;
}
