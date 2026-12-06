import type { MemberStore } from './member-store.svelte';

/**
 * The signed-in user's uid, for pages inside the signed-in gate (which
 * unmounts them on sign-out). Throws when used outside it.
 */
export function signedInUid(member: MemberStore): string {
  const uid = member.user?.uid;
  if (!uid) throw new Error('signedInUid: no signed-in user (page outside the signed-in gate?)');
  return uid;
}
