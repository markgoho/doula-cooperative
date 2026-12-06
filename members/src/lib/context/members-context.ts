// The members app's real dependencies, shared through Svelte context. Pages call
// getMembers(); tests render feature components with fakes as props.
import type { Request } from '../api/request';
import type { MemberStore } from '../members/member-store.svelte';
import type { Session } from '../session/session';

export interface MembersContext {
  session: Session;
  request: Request;
  /** The signed-in user and their Member document. */
  member: MemberStore;
}

export const MEMBERS_CONTEXT_KEY = Symbol('members');
