import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeSession } from '../testing/fake-session';
import ForgotPassword from './ForgotPassword.svelte';

const SUCCESS =
  'Password reset email sent! Please check your inbox and follow the instructions to reset your password.';

describe('ForgotPassword', () => {
  it('renders the forgot password form', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
    expect(screen.getByLabelText('Email Address')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Sign In' })).toBeVisible();
  });

  it('shows a validation error when the email is touched but empty', async () => {
    const { user } = setup();

    await user.click(screen.getByLabelText('Email Address'));
    await user.tab();

    expect(screen.getByText('Email is required')).toBeVisible();
  });

  it('shows a validation error for an invalid email', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Email Address'), 'not-an-email');
    await user.tab();

    expect(screen.getByText('Please enter a valid email address')).toBeVisible();
  });

  it('sends the reset email, confirms, and clears the form', async () => {
    const { user, session } = setup();

    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    expect(session.sendPasswordResetEmail).toHaveBeenCalledWith('test@example.com');
    expect(await screen.findByText(SUCCESS)).toBeVisible();
    expect(screen.getByLabelText('Email Address')).toHaveValue('');
  });

  it('shows a disabled Sending... button while the email sends', async () => {
    const { user } = setup({
      send: () => new Promise((resolve) => setTimeout(resolve, 50)),
    });

    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Sending...' })).toBeNull());
  });

  it('shows the error, then replaces it with success on a retry', async () => {
    let shouldFail = true;
    const { user } = setup({
      send: async () => {
        if (shouldFail) throw new Error('Failed to send reset email');
      },
    });

    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    expect(await screen.findByText('Failed to send reset email')).toBeVisible();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    expect(await screen.findByText(SUCCESS)).toBeVisible();
    expect(screen.queryByText('Failed to send reset email')).toBeNull();
  });
});

function setup({ send }: { send?: () => Promise<void> } = {}) {
  const session = fakeSession(null, {
    sendPasswordResetEmail: vi.fn(send ?? (async () => {})),
  });
  render(ForgotPassword, { session });
  const user = userEvent.setup();
  return { user, session };
}
