import { profileApi } from '../api/profile-api';
import type { Request } from '../api/request';
import type { MemberStore } from '../members/member-store.svelte';

/** The profile API for the member's current slug; throws (as Angular did) when there's none yet. */
export function memberProfileApi(member: MemberStore, request: Request) {
  const slug = member.value?.slug;
  if (!slug) throw new Error('User slug not found. Please refresh the page.');
  return profileApi(request, slug);
}
