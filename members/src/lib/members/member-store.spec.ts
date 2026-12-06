import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import type { SignedInUser } from '../session/session';
import { fakeMember } from '../testing/fake-member-store';
import { fakeSession, signedInUser } from '../testing/fake-session';
import type { Member } from '../types/member';
import { inEffectRoot } from '../testing/in-effect-root.svelte';
import { createMemberStore } from './member-store.svelte';

describe('createMemberStore', () => {
  it('loads the signed-in member after refreshing role claims', async () => {
    const { store, loadMember, session } = setup();

    await vi.waitFor(() => expect(store.value).toEqual(fakeMember()));
    expect(session.idToken).toHaveBeenCalledWith(true);
    expect(loadMember).toHaveBeenCalledWith('user-1');
    expect(store.loading).toBe(false);
  });

  it('does not reload when the same user reports in again (token refresh)', async () => {
    const { store, loadMember, emit } = setup();
    await vi.waitFor(() => expect(store.value).toBeDefined());

    emit(signedInUser({ emailVerified: false }));
    flushSync();

    expect(store.user?.emailVerified).toBe(false);
    expect(loadMember).toHaveBeenCalledOnce();
  });

  it('clears the member on sign-out', async () => {
    const { store, emit } = setup();
    await vi.waitFor(() => expect(store.value).toBeDefined());

    emit(null);
    flushSync();

    expect(store.user).toBeNull();
    expect(store.value).toBeUndefined();
  });

  it('reloads on demand', async () => {
    const { store, loadMember } = setup();
    await vi.waitFor(() => expect(store.value).toBeDefined());

    store.reload();
    flushSync();

    await vi.waitFor(() => expect(loadMember).toHaveBeenCalledTimes(2));
  });

  it('reports a load failure', async () => {
    const failure = new Error('boom');
    const { store } = setup({ loadMember: vi.fn(async () => Promise.reject(failure)) });

    await vi.waitFor(() => expect(store.error).toBe(failure));
    expect(store.loading).toBe(false);
  });

  it('still loads when the token refresh fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const session = fakeSession(signedInUser(), {
      idToken: vi.fn(async () => Promise.reject(new Error('offline'))),
    });
    const { store } = setup({ session });

    await vi.waitFor(() => expect(store.value).toEqual(fakeMember()));
  });
});

function setup({
  session = fakeSession(signedInUser()),
  loadMember = vi.fn(async (): Promise<Member | undefined> => fakeMember()),
}: {
  session?: ReturnType<typeof fakeSession>;
  loadMember?: (uid: string) => Promise<Member | undefined>;
} = {}) {
  let listener: (user: SignedInUser | null) => void = () => {};
  vi.mocked(session.onChange).mockImplementation((cb: (user: SignedInUser | null) => void) => {
    listener = cb;
    cb(signedInUser());
    return () => {};
  });
  const { value: store, cleanup } = inEffectRoot(() => createMemberStore(session, loadMember));
  flushSync();
  return {
    store,
    session,
    loadMember: loadMember as ReturnType<typeof vi.fn>,
    cleanup,
    emit: (user: SignedInUser | null) => listener(user),
  };
}
