import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { resolve } from '$app/paths';
import { describe, expect, it, vi } from 'vitest';
import type { SignedInUser } from '../session/session';
import { signedInUser } from '../testing/fake-session';
import AuthGate from './AuthGate.svelte';
import type { GateRedirect } from './gate-redirect';

describe('AuthGate', () => {
  describe('signed-in (requireAuth)', () => {
    it('redirects an unauthenticated user to sign-in', () => {
      const { onRedirect } = setup({ user: null, requestedUrl: '/protected' });

      expect(onRedirect).toHaveBeenCalledWith(
        expect.objectContaining({ route: '/(auth)/sign-in' }),
      );
      expect(screen.queryByText('Protected page')).toBeNull();
    });

    it('keeps the requested path and query as the sign-in returnUrl', () => {
      const { redirectedTo } = setup({ user: null, requestedUrl: '/protected?tab=open' });

      expect(redirectedTo()).toBe('/sign-in?returnUrl=%2Fprotected%3Ftab%3Dopen');
    });

    it('allows an authenticated user through', () => {
      const { onRedirect } = setup({ user: signedInUser() });

      expect(screen.getByText('Protected page')).toBeVisible();
      expect(onRedirect).not.toHaveBeenCalled();
    });

    it('waits for the session to report in before deciding', async () => {
      const { onRedirect, rerender } = setup({ user: undefined });

      expect(screen.queryByText('Protected page')).toBeNull();
      expect(onRedirect).not.toHaveBeenCalled();

      await rerender({ user: signedInUser({ uid: 'restored' }) });

      expect(screen.getByText('Protected page')).toBeVisible();
      expect(onRedirect).not.toHaveBeenCalled();
    });

    it('sends the user to sign-in when they sign out later', async () => {
      const { onRedirect, rerender, redirectedTo } = setup({
        user: signedInUser(),
        requestedUrl: '/protected?tab=open',
      });

      await rerender({ user: null });

      expect(onRedirect).toHaveBeenCalledOnce();
      expect(redirectedTo()).toBe('/sign-in?returnUrl=%2Fprotected%3Ftab%3Dopen');
      expect(screen.queryByText('Protected page')).toBeNull();
    });
  });

  describe('signed-out (requireUnauth)', () => {
    it('redirects an authenticated user to membership', () => {
      const { redirectedTo } = setup({ require: 'signed-out', user: signedInUser() });

      expect(redirectedTo()).toBe('/membership');
      expect(screen.queryByText('Protected page')).toBeNull();
    });

    it('allows an unauthenticated user to reach the guest-only page', () => {
      const { onRedirect } = setup({ require: 'signed-out', user: null });

      expect(screen.getByText('Protected page')).toBeVisible();
      expect(onRedirect).not.toHaveBeenCalled();
    });

    it('leaves navigation to the page when the user signs in there', async () => {
      const { onRedirect, rerender } = setup({ require: 'signed-out', user: null });

      await rerender({ user: signedInUser() });

      expect(onRedirect).not.toHaveBeenCalled();
      expect(screen.getByText('Protected page')).toBeVisible();
    });

    it('lets a visitor sign in after the session restores as signed out', async () => {
      const { onRedirect, rerender } = setup({ require: 'signed-out', user: undefined });

      await rerender({ user: null });
      expect(screen.getByText('Protected page')).toBeVisible();

      await rerender({ user: signedInUser() });

      expect(onRedirect).not.toHaveBeenCalled();
      expect(screen.getByText('Protected page')).toBeVisible();
    });

    it('decides once the session reports in, then holds that decision', async () => {
      const { onRedirect, rerender, redirectedTo } = setup({
        require: 'signed-out',
        user: undefined,
      });

      expect(screen.queryByText('Protected page')).toBeNull();

      await rerender({ user: signedInUser() });

      expect(onRedirect).toHaveBeenCalledOnce();
      expect(redirectedTo()).toBe('/membership');
    });
  });
});

const protectedPage = createRawSnippet(() => ({ render: () => '<p>Protected page</p>' }));

function setup({
  require = 'signed-in',
  user,
  requestedUrl = '/protected',
}: {
  require?: 'signed-in' | 'signed-out';
  user: SignedInUser | null | undefined;
  requestedUrl?: string;
}) {
  const onRedirect = vi.fn<(target: GateRedirect) => void>();
  const { rerender } = render(AuthGate, {
    user,
    require,
    requestedUrl,
    onRedirect,
    children: protectedPage,
  });
  /** The URL the layout would navigate to for the latest redirect. */
  const redirectedTo = () => {
    const target = onRedirect.mock.lastCall?.[0];
    return target && `${resolve(target.route)}${target.search}`;
  };
  return { onRedirect, rerender, redirectedTo };
}
