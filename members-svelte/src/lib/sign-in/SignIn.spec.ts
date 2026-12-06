import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import AuthGate from '../components/AuthGate.svelte';
import type { GateRedirect } from '../components/gate-redirect';
import type { SignedInUser } from '../session/session';
import { fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import { fakeSession, signedInUser } from '../testing/fake-session';
import SignIn from './SignIn.svelte';

const SYNC_EMAIL = 'POST /api/members/member-1/sync-email';

describe('SignIn', () => {
  it('renders the sign in form', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
    expect(screen.getByLabelText('Email Address')).toBeVisible();
    expect(screen.getByLabelText('Password')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Forgot your password?' })).toBeVisible();
  });

  it('shows validation errors when fields are touched but empty', async () => {
    const { user } = setup();

    await user.click(screen.getByLabelText('Email Address'));
    await user.tab();
    await user.tab();

    expect(screen.getByText('Email is required')).toBeVisible();
    expect(screen.getByText('Password is required')).toBeVisible();
  });

  it('shows a validation error for an invalid email', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Email Address'), 'not-an-email');
    await user.click(screen.getByLabelText('Password'));

    expect(screen.getByText('Please enter a valid email address')).toBeVisible();
  });

  it('disables the submit button when the form is invalid', async () => {
    const { user } = setup();

    expect(screen.getByRole('button', { name: 'Sign In' })).toBeDisabled();

    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');

    expect(screen.getByRole('button', { name: 'Sign In' })).toBeDisabled();
  });

  it('enables the submit button when the form is valid', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');

    expect(screen.getByRole('button', { name: 'Sign In' })).toBeEnabled();
  });

  it('signs the user in with valid credentials', async () => {
    const { signIn, session } = setup();

    await signIn();

    expect(session.signIn).toHaveBeenCalledWith('test@example.com', 'password123');
    expect(screen.queryByText(/error/i)).toBeNull();
  });

  it('shows a loading state during sign in', async () => {
    const { signIn } = setup({
      signInImplementation: async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return signedInUser({ uid: 'member-1' });
      },
    });

    await signIn();

    expect(screen.getByRole('button', { name: 'Signing In...' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Signing In...' })).toBeDisabled();

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Signing In...' })).toBeNull();
    });
  });

  it('displays an error message when sign in fails', async () => {
    const { signIn } = setup({
      signInImplementation: async () => {
        throw new Error('Invalid credentials');
      },
    });

    await signIn({ password: 'wrong-password' });

    expect(await screen.findByText('Invalid credentials')).toBeVisible();
  });

  it('clears the error message when submitting the form again', async () => {
    let shouldFail = true;
    const { user, signIn } = setup({
      signInImplementation: async () => {
        if (shouldFail) throw new Error('Invalid credentials');
        return signedInUser({ uid: 'member-1' });
      },
    });

    await signIn({ password: 'wrong-password' });
    expect(await screen.findByText('Invalid credentials')).toBeVisible();

    shouldFail = false;
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'correct-password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.queryByText('Invalid credentials')).toBeNull();
    });
  });

  describe('after sign-in', () => {
    it('goes to the membership page by default', async () => {
      const { signIn, onNavigate } = setup();
      await signIn();
      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/membership');
      });
    });

    it('returns to the page requested before sign-in', async () => {
      const { signIn, onNavigate } = setup({ returnUrl: '/referrals/req-abc?from=email' });
      await signIn();
      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/referrals/req-abc?from=email');
      });
    });

    it.each([
      ['another origin', 'https://evil.example/referrals'],
      ['a protocol-relative URL', '//evil.example/referrals'],
      ['a backslash protocol-relative URL', String.raw`/\evil.example`],
      ['a relative path without a leading slash', 'referrals/req-abc'],
      ['a javascript: URL', 'javascript:alert(1)'],
    ])('ignores %s and goes to the membership page', async (_name, returnUrl) => {
      const { signIn, onNavigate } = setup({ returnUrl });
      await signIn();
      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/membership');
      });
    });
  });

  it('syncs the member email after sign-in when redirected from the email change flow', async () => {
    const { signIn, request, member, onNavigate } = setup({ message: 'email-changed' });

    await signIn();

    await waitFor(() => {
      expect(request).toHaveBeenCalledWith('POST', '/api/members/member-1/sync-email', {});
    });
    expect(request).toHaveBeenCalledOnce();
    expect(member.reload).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledWith('/membership');
    });
  });

  it('shows sync errors after sign-in when the email sync fails', async () => {
    const { signIn, onNavigate } = setup({
      message: 'email-changed',
      syncEmail: new ApiError(401, { error: 'Unauthorized' }),
    });

    await signIn();

    expect(await screen.findByText('You must be signed in to update your email.')).toBeVisible();
    expect(onNavigate).not.toHaveBeenCalled();
  });

  describe('signing in from a deep link', () => {
    it('lands a signed-out visitor to /referrals/:id on that Referral after sign-in', async () => {
      const returnUrl = returnUrlFromGate('/referrals/req-abc');
      const { signIn, onNavigate } = setup({ returnUrl });

      expect(screen.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
      await signIn();

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/referrals/req-abc');
      });
    });

    it('ignores a returnUrl pointing at another origin', async () => {
      const returnUrl = new URLSearchParams('returnUrl=%2F%2Fevil.example%2Freferrals').get(
        'returnUrl',
      );
      const { signIn, onNavigate } = setup({ returnUrl });

      await signIn();

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/membership');
      });
    });
  });
});

/** The returnUrl the signed-in gate puts on /sign-in when a signed-out visitor opens `url`. */
function returnUrlFromGate(url: string): string | null {
  const onRedirect = vi.fn<(target: GateRedirect) => void>();
  const { unmount } = render(AuthGate, {
    user: null,
    require: 'signed-in',
    requestedUrl: url,
    onRedirect,
    children: createRawSnippet(() => ({ render: () => '<p>Referral page</p>' })),
  });
  unmount();
  const search = onRedirect.mock.lastCall?.[0].search ?? '';
  return new URLSearchParams(search).get('returnUrl');
}

function setup({
  signInImplementation = async () => signedInUser({ uid: 'member-1' }),
  message,
  returnUrl,
  syncEmail = undefined,
}: {
  signInImplementation?: () => Promise<SignedInUser>;
  message?: string;
  returnUrl?: string | null;
  syncEmail?: unknown;
} = {}) {
  const session = fakeSession(null, { signIn: vi.fn(signInImplementation) });
  const request = fakeRequest({ [SYNC_EMAIL]: syncEmail });
  const member = fakeMemberStore({ user: null, value: undefined });
  const onNavigate = vi.fn<(url: string) => Promise<void>>(async () => {});
  vi.spyOn(console, 'error').mockReturnValue(undefined);

  render(SignIn, { session, request, member, message, returnUrl, onNavigate });
  const user = userEvent.setup();

  const signIn = async ({ password = 'password123' }: { password?: string } = {}) => {
    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
  };

  return { user, session, request, member, onNavigate, signIn };
}
