import { vi } from 'vitest';
import type { Session, SignedInUser } from '../session/session';

/** A Session already resolved to `user`, with every method a vi.fn the test can assert on or override. */
export function fakeSession(user: SignedInUser | null, overrides: Partial<Session> = {}) {
  return {
    onChange: vi.fn((cb: (u: SignedInUser | null) => void) => {
      cb(user);
      return () => {};
    }),
    signIn: vi.fn(async () => user ?? { uid: 'u-1', email: null, isAdmin: false }),
    signOut: vi.fn(async () => {}),
    sendPasswordResetEmail: vi.fn(async () => {}),
    idToken: vi.fn(async () => (user ? 'token' : null)),
    ...overrides,
  } satisfies Session;
}
