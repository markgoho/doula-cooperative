import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { fakeRequest } from '../testing/fake-request';
import { fakeSession, signedInUser } from '../testing/fake-session';
import AuthActions from './AuthActions.svelte';

type AuthActionMode = 'verifyAndChangeEmail' | 'verifyEmail' | 'resetPassword' | 'recoverEmail';

const VERIFY_EMAIL = 'POST /api/members/test-uid/verify-email';

describe('AuthActions', () => {
  describe('verifyEmail mode', () => {
    it('shows the processing state', async () => {
      setup({ mode: 'verifyEmail', oobCode: 'valid-code-123', applyActionCode: pending });

      expect(await screen.findByText('Processing...')).toBeVisible();
    });

    it('applies the action code and reloads the user', async () => {
      const { session } = setup({ mode: 'verifyEmail', oobCode: 'valid-code-123' });

      await waitFor(() => {
        expect(session.reloadUser).toHaveBeenCalled();
      });
      expect(session.applyActionCode).toHaveBeenCalledWith('valid-code-123');
    });

    it('displays an error message when the action code is invalid', async () => {
      const { session } = setup({
        mode: 'verifyEmail',
        oobCode: 'invalid-code',
        shouldSucceed: false,
        errorMessage: 'Invalid action code',
      });

      expect(await screen.findByText('There was a problem')).toBeVisible();
      expect(await screen.findByText('Invalid action code')).toBeVisible();
      expect(session.applyActionCode).toHaveBeenCalledWith('invalid-code');
    });

    it('handles network errors gracefully', async () => {
      setup({
        mode: 'verifyEmail',
        oobCode: 'network-error-code',
        shouldSucceed: false,
        errorMessage: 'Network request failed',
      });

      expect(await screen.findByText('There was a problem')).toBeVisible();
      expect(await screen.findByText('Network request failed')).toBeVisible();
    });

    it('redirects to sign-in after verifyAndChangeEmail', async () => {
      const { session, request, onNavigate } = setup({
        mode: 'verifyAndChangeEmail',
        oobCode: 'change-email-code',
      });

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/sign-in?message=email-changed');
      });
      expect(session.reloadUser).toHaveBeenCalledOnce();
      expect(request).not.toHaveBeenCalled();
    });

    it('redirects to sign-in after verifyAndChangeEmail when reload tolerates an expired session', async () => {
      // Session.reloadUser resolves on an expired session (firebase.ts swallows it).
      const { session, request, onNavigate } = setup({
        mode: 'verifyAndChangeEmail',
        oobCode: 'change-email-token-expired',
      });

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/sign-in?message=email-changed');
      });
      expect(session.reloadUser).toHaveBeenCalledOnce();
      expect(request).not.toHaveBeenCalled();
    });

    it('surfaces an error when reload fails before sync can run', async () => {
      const { request, onNavigate } = setup({
        mode: 'verifyAndChangeEmail',
        oobCode: 'change-email-reload-fail',
        reloadUserError: new Error('Failed to reload user data.'),
      });

      expect(await screen.findByText('There was a problem')).toBeVisible();
      expect(await screen.findByText('Failed to reload user data.')).toBeVisible();
      expect(request).not.toHaveBeenCalled();
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it('redirects to sign-in instead of syncing on the action page after the Auth update', async () => {
      const { request, onNavigate } = setup({
        mode: 'verifyAndChangeEmail',
        oobCode: 'change-email-sync-fail',
      });

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/sign-in?message=email-changed');
      });
      expect(request).not.toHaveBeenCalled();
      expect(screen.queryByText('There was a problem')).toBeNull();
    });

    it('skips the email sync for verifyEmail', async () => {
      const { request, onNavigate } = setup({ mode: 'verifyEmail', oobCode: 'verify-email-code' });

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/membership');
      });
      expect(request).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword mode', () => {
    it('shows the reset form after initial processing', async () => {
      setup({ mode: 'resetPassword', oobCode: 'reset-code-123' });

      expect(await screen.findByText('Reset your password')).toBeVisible();
    });

    it('verifies the code and shows the password reset form', async () => {
      const { session } = setup({ mode: 'resetPassword', oobCode: 'reset-code-123' });

      expect(await screen.findByText('Reset your password')).toBeVisible();
      expect(session.verifyPasswordResetCode).toHaveBeenCalledWith('reset-code-123');
      expect(screen.getByText(/Setting a new password for/)).toBeVisible();
      expect(screen.getByText('user@example.com')).toBeVisible();
    });

    it('shows a generic message when the email is not available', async () => {
      setup({ mode: 'resetPassword', oobCode: 'reset-code-456', userEmail: '' });

      expect(await screen.findByText('Reset your password')).toBeVisible();
      expect(screen.getByText('Enter your new password below.')).toBeVisible();
    });

    it('resets the password with valid inputs', async () => {
      const { session, setNewPassword } = setup({
        mode: 'resetPassword',
        oobCode: 'reset-code-789',
      });

      await setNewPassword('newPassword123');

      expect(session.confirmPasswordReset).toHaveBeenCalledWith('reset-code-789', 'newPassword123');
    });

    it('shows a validation error when the password is too short', async () => {
      const { setNewPassword } = setup({ mode: 'resetPassword', oobCode: 'reset-code-short' });

      await setNewPassword('12345');

      expect(await screen.findByText('Password must be at least 6 characters.')).toBeVisible();
    });

    it('shows an error when the passwords do not match', async () => {
      const { setNewPassword } = setup({ mode: 'resetPassword', oobCode: 'reset-code-mismatch' });

      await setNewPassword('password123', 'differentPassword');

      expect(await screen.findByText('Passwords do not match.')).toBeVisible();
    });

    it('shows validation errors when the form is submitted empty', async () => {
      const { user } = setup({ mode: 'resetPassword', oobCode: 'reset-code-empty' });

      expect(await screen.findByText('Reset your password')).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Set new password' }));

      expect(await screen.findByText('Password must be at least 6 characters.')).toBeVisible();
      expect(screen.getByText('Please confirm your password.')).toBeVisible();
    });

    it('handles a password reset failure', async () => {
      const { session, setNewPassword } = setup({
        mode: 'resetPassword',
        oobCode: 'reset-code-fail',
        verifyCodeShouldSucceed: true,
        confirmResetShouldSucceed: false,
        errorMessage: 'Password reset failed',
      });

      await setNewPassword('newPassword123');

      expect(session.confirmPasswordReset).toHaveBeenCalled();
      expect(await screen.findByText('There was a problem')).toBeVisible();
      expect(screen.getByText('Password reset failed')).toBeVisible();
    });

    it('handles an invalid reset code', async () => {
      setup({
        mode: 'resetPassword',
        oobCode: 'invalid-reset-code',
        verifyCodeShouldSucceed: false,
        errorMessage: 'Invalid or expired action code',
      });

      expect(await screen.findByText('There was a problem')).toBeVisible();
      expect(screen.getByText('Invalid or expired action code')).toBeVisible();
    });

    it('auto-signs in and navigates to membership after a password reset', async () => {
      const { session, request, onNavigate, setNewPassword } = setup({
        mode: 'resetPassword',
        oobCode: 'reset-code-auto',
      });

      await setNewPassword('newPassword123');

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/membership');
      });
      expect(session.signIn).toHaveBeenCalledWith('user@example.com', 'newPassword123');
      expect(request).toHaveBeenCalledOnce();
      expect(request).toHaveBeenCalledWith('POST', '/api/members/test-uid/verify-email', {});
    });

    it('falls back to the sign-in page when auto-sign-in fails', async () => {
      const { session, onNavigate, setNewPassword } = setup({
        mode: 'resetPassword',
        oobCode: 'reset-code-signin-fail',
        signInShouldSucceed: false,
      });

      await setNewPassword('newPassword123');

      expect(await screen.findByText('Success')).toBeVisible();
      expect(session.confirmPasswordReset).toHaveBeenCalled();
      expect(
        screen.getByText('Password has been reset successfully. You can now sign in.'),
      ).toBeVisible();
      expect(onNavigate).toHaveBeenCalledWith('/sign-in?email=user%40example.com');
    });

    it('skips auto-sign-in and redirects to sign-in when the email is empty', async () => {
      const { session, onNavigate, setNewPassword } = setup({
        mode: 'resetPassword',
        oobCode: 'reset-code-no-email',
        userEmail: '',
      });

      await setNewPassword('newPassword123');

      expect(await screen.findByText('Success')).toBeVisible();
      expect(session.confirmPasswordReset).toHaveBeenCalled();
      expect(session.signIn).not.toHaveBeenCalled();
      expect(onNavigate).toHaveBeenCalledWith('/sign-in');
    });

    it('navigates to membership even when verifyEmail fails after sign-in', async () => {
      const { request, onNavigate, setNewPassword } = setup({
        mode: 'resetPassword',
        oobCode: 'reset-code-verify-fail',
        verifyEmailShouldSucceed: false,
      });

      await setNewPassword('newPassword123');

      await waitFor(() => {
        expect(onNavigate).toHaveBeenCalledWith('/membership');
      });
      expect(request).toHaveBeenCalledOnce();
    });
  });

  describe('recoverEmail mode', () => {
    it('shows the recovery success message', async () => {
      setup({ mode: 'recoverEmail', oobCode: 'recover-code-123' });

      expect(await screen.findByText('Success')).toBeVisible();
      expect(
        screen.getByText(
          'Your email has been restored. Please check your inbox to secure your account.',
        ),
      ).toBeVisible();
    });

    it('recovers the email and sends a password reset email', async () => {
      const { session } = setup({ mode: 'recoverEmail', oobCode: 'recover-code-123' });

      expect(await screen.findByText('Success')).toBeVisible();
      expect(session.checkActionCodeEmail).toHaveBeenCalledWith('recover-code-123');
      expect(session.applyActionCode).toHaveBeenCalledWith('recover-code-123');
      expect(session.sendPasswordResetEmail).toHaveBeenCalledWith('restored@example.com');
    });

    it('handles email recovery without a restored email', async () => {
      const { session } = setup({
        mode: 'recoverEmail',
        oobCode: 'recover-code-no-email',
        restoredEmail: '',
      });

      expect(await screen.findByText('Success')).toBeVisible();
      expect(session.checkActionCodeEmail).toHaveBeenCalledWith('recover-code-no-email');
      expect(session.applyActionCode).toHaveBeenCalledWith('recover-code-no-email');
      expect(session.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('goes to continueUrl when provided', async () => {
      const { session, onLeave, onNavigate } = setup({
        mode: 'recoverEmail',
        oobCode: 'recover-code-continue',
        continueUrl: 'https://example.com/custom-page',
      });

      await waitFor(() => {
        expect(onLeave).toHaveBeenCalledWith('https://example.com/custom-page');
      });
      expect(session.checkActionCodeEmail).toHaveBeenCalled();
      expect(session.applyActionCode).toHaveBeenCalled();
      expect(onNavigate).not.toHaveBeenCalled();
    });

    it('handles an email recovery failure', async () => {
      setup({
        mode: 'recoverEmail',
        oobCode: 'recover-code-fail',
        shouldSucceed: false,
        errorMessage: 'Failed to recover email',
      });

      expect(await screen.findByText('There was a problem')).toBeVisible();
      expect(screen.getByText('Failed to recover email')).toBeVisible();
    });
  });

  describe('missing code', () => {
    it('does not process when oobCode is empty', async () => {
      const { session } = setup({ mode: 'verifyEmail', oobCode: '' });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(session.applyActionCode).not.toHaveBeenCalled();
      expect(session.verifyPasswordResetCode).not.toHaveBeenCalled();
      expect(session.checkActionCodeEmail).not.toHaveBeenCalled();
    });
  });

  // Ported from auth-actions.integration.spec.ts: where each flow sends the member.
  describe('navigation flow', () => {
    describe('verifyEmail', () => {
      it('navigates to the membership page after successful email verification', async () => {
        const { onNavigate } = setup({ mode: 'verifyEmail', oobCode: 'valid-code' });

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/membership');
        });
      });

      it('redirects to sign-in after verifyAndChangeEmail', async () => {
        const { onNavigate } = setup({
          mode: 'verifyAndChangeEmail',
          oobCode: 'change-email-code',
        });

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/sign-in?message=email-changed');
        });
      });

      it('stays on the auth-actions page when verification fails', async () => {
        const { onNavigate } = setup({
          mode: 'verifyEmail',
          oobCode: 'invalid-code',
          shouldSucceed: false,
          errorMessage: 'Invalid verification code',
        });

        expect(await screen.findByText('There was a problem')).toBeVisible();
        expect(onNavigate).not.toHaveBeenCalled();
      });
    });

    describe('resetPassword', () => {
      it('navigates to the membership page after a password reset with auto-sign-in', async () => {
        const { onNavigate, setNewPassword } = setup({
          mode: 'resetPassword',
          oobCode: 'reset-code',
        });

        await setNewPassword('newSecurePassword123');

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/membership');
        });
      });

      it('navigates to the sign-in page when auto-sign-in fails after a password reset', async () => {
        const { onNavigate, setNewPassword } = setup({
          mode: 'resetPassword',
          oobCode: 'reset-code',
          signInShouldSucceed: false,
        });

        await setNewPassword('newSecurePassword123');

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/sign-in?email=user%40example.com');
        });
      });

      it('navigates to membership even when verifyEmail fails after sign-in', async () => {
        const { onNavigate, setNewPassword } = setup({
          mode: 'resetPassword',
          oobCode: 'reset-code',
          verifyEmailShouldSucceed: false,
        });

        await setNewPassword('newSecurePassword123');

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/membership');
        });
      });

      it('navigates to sign-in when the email is empty after a password reset', async () => {
        const { onNavigate, setNewPassword } = setup({
          mode: 'resetPassword',
          oobCode: 'reset-code',
          userEmail: '',
        });

        await setNewPassword('newSecurePassword123');

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/sign-in');
        });
      });

      it('stays on the auth-actions page when the password reset fails', async () => {
        const { onNavigate, setNewPassword } = setup({
          mode: 'resetPassword',
          oobCode: 'reset-code-fail',
          verifyCodeShouldSucceed: true,
          confirmResetShouldSucceed: false,
          errorMessage: 'Password reset failed',
        });

        await setNewPassword('newPassword123');

        expect(await screen.findByText('There was a problem')).toBeVisible();
        expect(onNavigate).not.toHaveBeenCalled();
      });

      it('stays on the auth-actions page when code verification fails', async () => {
        const { onNavigate } = setup({
          mode: 'resetPassword',
          oobCode: 'invalid-reset-code',
          verifyCodeShouldSucceed: false,
          errorMessage: 'Invalid or expired code',
        });

        expect(await screen.findByText('There was a problem')).toBeVisible();
        expect(onNavigate).not.toHaveBeenCalled();
      });
    });

    describe('recoverEmail', () => {
      it('navigates to the sign-in page after a successful email recovery', async () => {
        const { onNavigate } = setup({ mode: 'recoverEmail', oobCode: 'recover-code' });

        await waitFor(() => {
          expect(onNavigate).toHaveBeenCalledWith('/sign-in');
        });
      });

      it('stays on the auth-actions page when email recovery fails', async () => {
        const { onNavigate } = setup({
          mode: 'recoverEmail',
          oobCode: 'invalid-recover-code',
          shouldSucceed: false,
          errorMessage: 'Invalid recovery code',
        });

        expect(await screen.findByText('There was a problem')).toBeVisible();
        expect(onNavigate).not.toHaveBeenCalled();
      });

      it('respects continueUrl and leaves the app for it', async () => {
        const { onLeave } = setup({
          mode: 'recoverEmail',
          oobCode: 'recover-code',
          continueUrl: 'https://example.com/custom',
        });

        await waitFor(() => {
          expect(onLeave).toHaveBeenCalledWith('https://example.com/custom');
        });
      });
    });
  });
});

/** Never settles, so the page stays on Processing... */
const pending = () => new Promise<void>(() => {});

function setup({
  mode,
  oobCode,
  continueUrl = '',
  shouldSucceed = true,
  verifyCodeShouldSucceed = shouldSucceed,
  confirmResetShouldSucceed = shouldSucceed,
  signInShouldSucceed = true,
  verifyEmailShouldSucceed = true,
  reloadUserError,
  errorMessage = 'An error occurred',
  restoredEmail = 'restored@example.com',
  userEmail = 'user@example.com',
  applyActionCode,
}: {
  mode: AuthActionMode;
  oobCode: string;
  continueUrl?: string;
  shouldSucceed?: boolean;
  verifyCodeShouldSucceed?: boolean;
  confirmResetShouldSucceed?: boolean;
  signInShouldSucceed?: boolean;
  verifyEmailShouldSucceed?: boolean;
  reloadUserError?: Error;
  errorMessage?: string;
  restoredEmail?: string;
  userEmail?: string;
  applyActionCode?: () => Promise<void>;
}) {
  vi.spyOn(console, 'error').mockReturnValue(undefined);
  const fail = () => Promise.reject(new Error(errorMessage));

  const session = fakeSession(null, {
    applyActionCode: vi.fn(applyActionCode ?? (() => (shouldSucceed ? Promise.resolve() : fail()))),
    reloadUser: vi.fn(() =>
      reloadUserError ? Promise.reject(reloadUserError) : Promise.resolve(),
    ),
    verifyPasswordResetCode: vi.fn(() =>
      verifyCodeShouldSucceed ? Promise.resolve(userEmail) : fail(),
    ),
    confirmPasswordReset: vi.fn(() => (confirmResetShouldSucceed ? Promise.resolve() : fail())),
    signIn: vi.fn(() =>
      signInShouldSucceed
        ? Promise.resolve(signedInUser({ uid: 'test-uid' }))
        : Promise.reject(new Error('Sign in failed')),
    ),
    checkActionCodeEmail: vi.fn(() => (shouldSucceed ? Promise.resolve(restoredEmail) : fail())),
  });
  const request = fakeRequest({
    [VERIFY_EMAIL]: verifyEmailShouldSucceed ? undefined : new ApiError(500, {}),
  });
  const onNavigate = vi.fn<(url: string) => Promise<void>>(async () => {});
  const onLeave = vi.fn();

  render(AuthActions, { session, request, mode, oobCode, continueUrl, onNavigate, onLeave });
  const user = userEvent.setup();

  /** Waits for the reset form, fills it in and submits. */
  const setNewPassword = async (password: string, confirmation = password) => {
    expect(await screen.findByText('Reset your password')).toBeVisible();
    await user.type(screen.getByLabelText('New password'), password);
    await user.type(screen.getByLabelText('Confirm new password'), confirmation);
    await user.click(screen.getByRole('button', { name: 'Set new password' }));
  };

  return { user, session, request, onNavigate, onLeave, setNewPassword };
}
