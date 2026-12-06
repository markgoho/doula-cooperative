import { setContext } from 'svelte';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { httpRequest } from '../api/http-request';
import { membershipApi } from '../api/membership-api';
import { firebaseSession } from '../firebase';
import { createMemberStore } from '../members/member-store.svelte';
import { MEMBERS_CONTEXT_KEY, type MembersContext } from './members-context';

/** Builds the real Session, Request and member store and puts them in context for descendants. */
export function provideMembers(): MembersContext {
  const session = firebaseSession();
  const onUnauthorized = () => {
    // Token invalid or revoked: sign out and send to /sign-in.
    session
      .signOut()
      .catch((error: unknown) => console.error('Sign out after 401 failed:', error))
      .finally(() => void goto(resolve('/(auth)/sign-in')));
  };
  const request = httpRequest(fetch, () => session.idToken(), onUnauthorized);
  const members: MembersContext = {
    session,
    request,
    member: createMemberStore(session, (uid) => membershipApi(request, uid).getMember()),
  };
  setContext(MEMBERS_CONTEXT_KEY, members);
  return members;
}
