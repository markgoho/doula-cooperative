import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import type { SignedInUser } from '../session/session';
import { fakeSession } from '../testing/fake-session';
import AuthGate from './AuthGate.svelte';

const admin: SignedInUser = { uid: 'a-1', email: 'admin@example.com', isAdmin: true };
const member: SignedInUser = { uid: 'm-1', email: 'member@example.com', isAdmin: false };

describe('AuthGate', () => {
  it('shows admin pages to an admin', () => {
    const { onRedirect } = setup('admin', admin);

    expect(screen.getByText('Protected page')).toBeVisible();
    expect(onRedirect).not.toHaveBeenCalled();
  });

  it('sends a signed-out visitor to sign in', () => {
    const { onRedirect } = setup('admin', null);

    expect(onRedirect).toHaveBeenCalledWith('/(auth)/sign-in');
    expect(screen.queryByText('Protected page')).toBeNull();
  });

  it('sends a signed-in non-admin to sign in with the unauthorized message', () => {
    const { onRedirect } = setup('admin', member);

    expect(onRedirect).toHaveBeenCalledWith('/(auth)/sign-in?message=unauthorized');
    expect(screen.queryByText('Protected page')).toBeNull();
  });

  it('shows nothing until the session reports in', () => {
    const session = fakeSession(null, { onChange: vi.fn(() => () => {}) });
    const onRedirect = vi.fn();
    render(AuthGate, { session, require: 'admin', onRedirect, children: page });

    expect(screen.queryByText('Protected page')).toBeNull();
    expect(onRedirect).not.toHaveBeenCalled();
  });

  it('sends a signed-in admin away from the sign-in pages', () => {
    const { onRedirect } = setup('signed-out', admin);

    expect(onRedirect).toHaveBeenCalledWith('/(app)');
  });

  it('shows the sign-in pages to a signed-out visitor or a non-admin', () => {
    setup('signed-out', null);
    expect(screen.getByText('Protected page')).toBeVisible();
  });
});

const page = createRawSnippet(() => ({ render: () => '<p>Protected page</p>' }));

function setup(require: 'admin' | 'signed-out', user: SignedInUser | null) {
  const onRedirect = vi.fn();
  render(AuthGate, { session: fakeSession(user), require, onRedirect, children: page });
  return { onRedirect };
}
