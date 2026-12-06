import { vi } from 'vitest';
import type { MemberStore } from '../members/member-store.svelte';
import type { SignedInUser } from '../session/session';
import type { Member } from '../types/member';
import { signedInUser } from './fake-session';

/** An active Member document for specs; override any field. */
export function fakeMember(overrides: Partial<Member> = {}): Member {
  return {
    uid: 'user-1',
    email: 'doula@example.com',
    createdAt: new Date('2024-01-15T12:00:00Z'),
    isAdmin: false,
    name: 'Jane Doula',
    membershipActive: true,
    ...overrides,
  };
}

/**
 * A MemberStore with fixed state (plain mutable fields: wrap in $state in a
 * .svelte.ts helper if a spec needs it to change). reload is a vi.fn.
 */
export function fakeMemberStore({
  user = signedInUser(),
  value = fakeMember(),
  error = undefined,
  loading = false,
}: {
  user?: SignedInUser | null | undefined;
  value?: Member | undefined;
  error?: unknown;
  loading?: boolean;
} = {}) {
  return { user, value, error, loading, reload: vi.fn() } satisfies MemberStore;
}
