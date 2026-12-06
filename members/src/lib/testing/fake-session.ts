import { vi } from 'vitest';
import type { Session, SignedInUser } from '../session/session';

/** A signed-in user for specs; override any field. */
export function signedInUser(overrides: Partial<SignedInUser> = {}): SignedInUser {
  return { uid: 'user-1', email: 'doula@example.com', emailVerified: true, ...overrides };
}

/** A Session already resolved to `user`, with every method a vi.fn the test can assert on or override. */
export function fakeSession(user: SignedInUser | null, overrides: Partial<Session> = {}) {
  return {
    onChange: vi.fn((cb: (u: SignedInUser | null) => void) => {
      cb(user);
      return () => {};
    }),
    signIn: vi.fn(async () => user ?? signedInUser()),
    signOut: vi.fn(async () => {}),
    idToken: vi.fn(async () => (user ? 'token' : null)),
    reloadUser: vi.fn(async () => {}),
    resendEmailVerification: vi.fn(async () => {}),
    sendPasswordResetEmail: vi.fn(async () => {}),
    verifyBeforeUpdateEmail: vi.fn(async () => {}),
    applyActionCode: vi.fn(async () => {}),
    checkActionCodeEmail: vi.fn(async () => undefined),
    verifyPasswordResetCode: vi.fn(async () => 'doula@example.com'),
    confirmPasswordReset: vi.fn(async () => {}),
    ...overrides,
  } satisfies Session;
}
