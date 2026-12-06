// Specs only: a MemberStore whose `value` a spec can change after render.
import { vi } from 'vitest';
import type { MemberStore } from '../../members/member-store.svelte';
import { signedInUser } from '../../testing/fake-session';
import type { Member } from '../../types/member';

export function fakeReactiveMember(initial: Member | undefined) {
  let value = $state(initial);
  return {
    user: signedInUser(),
    get value() {
      return value;
    },
    set value(next: Member | undefined) {
      value = next;
    },
    error: undefined,
    loading: false,
    reload: vi.fn(),
  } satisfies MemberStore;
}
