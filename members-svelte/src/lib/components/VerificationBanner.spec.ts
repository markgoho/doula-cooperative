import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SignedInUser } from '../session/session';
import { fakeSession, signedInUser } from '../testing/fake-session';
import VerificationBanner from './VerificationBanner.svelte';

describe('VerificationBanner', () => {
  it('does not show when there is no user', () => {
    setup({ user: null });

    expect(screen.queryByText(/Your email address is not verified/)).not.toBeInTheDocument();
  });

  it('does not show when the user is verified', () => {
    setup({ user: signedInUser({ emailVerified: true }) });

    expect(screen.queryByText(/Your email address is not verified/)).not.toBeInTheDocument();
  });

  it('shows when the user is not verified', () => {
    setup();

    expect(screen.getByText(/Your email address is not verified/)).toBeVisible();
  });

  it('shows the resend button', () => {
    setup();

    expect(screen.getByRole('button', { name: /Resend Verification Email/ })).toBeVisible();
  });

  it('resends the verification email when the button is clicked', async () => {
    const { user, session } = setup();

    await user.click(screen.getByRole('button', { name: /Resend Verification Email/ }));

    expect(session.resendEmailVerification).toHaveBeenCalledOnce();
  });
});

function setup({
  user = signedInUser({ emailVerified: false }),
}: { user?: SignedInUser | null } = {}) {
  vi.spyOn(console, 'log').mockReturnValue(undefined);
  const session = fakeSession(user);
  render(VerificationBanner, { user, session });
  return { user: userEvent.setup(), session };
}
