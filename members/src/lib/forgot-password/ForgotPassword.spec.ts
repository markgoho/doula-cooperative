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
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Sign In' })).toBeVisible();
  });

  it('shows a validation error when the email field is touched but empty', async () => {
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

  it('disables the submit button when the form is invalid', () => {
    setup();

    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeDisabled();
  });

  it('enables the submit button when the form is valid', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');

    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeEnabled();
  });

  it('sends the password reset email for a valid email', async () => {
    const { submit, session } = setup();

    await submit();

    await waitFor(() => {
      expect(session.sendPasswordResetEmail).toHaveBeenCalledWith('test@example.com');
    });
  });

  it('shows a loading state while the email sends', async () => {
    const { submit } = setup({
      send: () => new Promise((resolve) => setTimeout(resolve, 100)),
    });

    await submit();

    expect(screen.getByRole('button', { name: 'Sending...' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sending...' })).toBeDisabled();

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Sending...' })).toBeNull();
    });
  });

  it('displays a success message after sending the reset email', async () => {
    const { submit } = setup();

    await submit();

    expect(await screen.findByText(SUCCESS)).toBeVisible();
  });

  it('clears the form after a successful submission', async () => {
    const { submit } = setup();

    await submit();

    await waitFor(() => {
      expect(screen.getByLabelText('Email Address')).toHaveValue('');
    });
  });

  it('displays an error message when sending fails', async () => {
    const { submit } = setup({
      send: async () => {
        throw new Error('Failed to send reset email');
      },
    });

    await submit();

    expect(await screen.findByText('Failed to send reset email')).toBeVisible();
  });

  it('clears the error message when submitting the form again', async () => {
    let shouldFail = true;
    const { user, submit } = setup({
      send: async () => {
        if (shouldFail) throw new Error('Failed to send reset email');
      },
    });

    await submit();
    expect(await screen.findByText('Failed to send reset email')).toBeVisible();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    await waitFor(() => {
      expect(screen.queryByText('Failed to send reset email')).toBeNull();
    });
  });

  it('does not display success and error messages at the same time', async () => {
    let shouldFail = true;
    const { user, submit } = setup({
      send: async () => {
        if (shouldFail) throw new Error('Failed to send reset email');
      },
    });

    await submit();
    expect(await screen.findByText('Failed to send reset email')).toBeVisible();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));

    await waitFor(() => {
      expect(screen.queryByText('Failed to send reset email')).toBeNull();
      expect(screen.getByText(SUCCESS)).toBeVisible();
    });
  });
});

function setup({ send = async () => {} }: { send?: () => Promise<void> } = {}) {
  const session = fakeSession(null, { sendPasswordResetEmail: vi.fn(send) });
  render(ForgotPassword, { session });
  const user = userEvent.setup();

  const submit = async () => {
    await user.type(screen.getByLabelText('Email Address'), 'test@example.com');
    await user.click(screen.getByRole('button', { name: 'Send Reset Link' }));
  };

  return { user, session, submit };
}
