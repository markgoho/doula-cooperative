import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeSession, signedInUser } from '../testing/fake-session';
import ChangeEmail from './ChangeEmail.svelte';

describe('ChangeEmail', () => {
  it('renders the change email form', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Change Email Address' })).toBeVisible();
    expect(screen.getByLabelText('New Email Address')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send Verification Link' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to Membership' })).toBeVisible();
  });

  it('shows a validation error when the email field is touched but empty', async () => {
    const { user } = setup();

    await user.click(screen.getByLabelText('New Email Address'));
    await user.tab();

    expect(screen.getByText('Email is required')).toBeVisible();
  });

  it('shows a validation error for an invalid email', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('New Email Address'), 'not-an-email');
    await user.tab();

    expect(screen.getByText('Please enter a valid email address')).toBeVisible();
  });

  it('disables the submit button when the form is invalid', () => {
    setup();

    expect(screen.getByRole('button', { name: 'Send Verification Link' })).toBeDisabled();
  });

  it('enables the submit button when the form is valid', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('New Email Address'), 'new@example.com');

    expect(screen.getByRole('button', { name: 'Send Verification Link' })).toBeEnabled();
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

  it('displays a success message after sending the verification email', async () => {
    const { submit, session } = setup();

    await submit();

    expect(
      await screen.findByText(
        "We've sent a verification link to new@example.com. Click it to complete the change. You'll also get a notice at your current email.",
      ),
    ).toBeVisible();
    expect(session.verifyBeforeUpdateEmail).toHaveBeenCalledWith('new@example.com');
  });

  it('clears the form after a successful submission', async () => {
    const { submit } = setup();

    await submit();

    await waitFor(() => {
      expect(screen.getByLabelText('New Email Address')).toHaveValue('');
    });
  });

  it('displays an error message when sending fails', async () => {
    const { submit } = setup({ send: rejectWith(new Error('Failed to send verification email')) });

    await submit();

    expect(await screen.findByText('Failed to send verification email')).toBeVisible();
  });

  it('displays a fallback error message when a non-Error value is thrown', async () => {
    const { submit } = setup({ send: rejectWith('string rejection') });

    await submit();

    expect(
      await screen.findByText(
        'Something went wrong while sending the verification email. Please try again.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send Verification Link' })).toBeEnabled();
  });

  it('surfaces the "not signed in" error from the session', async () => {
    const { submit } = setup({
      send: rejectWith(new Error('You must be signed in to change your email.')),
    });

    await submit();

    expect(await screen.findByText('You must be signed in to change your email.')).toBeVisible();
  });

  it('displays the mapped requires-recent-login message', async () => {
    const message = 'For security, please sign out and sign back in before changing your email.';
    const { submit } = setup({ send: rejectWith(new Error(message)) });

    await submit();

    expect(await screen.findByText(message)).toBeVisible();
  });

  it('displays the mapped email-already-in-use message', async () => {
    const { submit } = setup({
      send: rejectWith(new Error('An account with this email already exists.')),
    });

    await submit('taken@example.com');

    expect(await screen.findByText('An account with this email already exists.')).toBeVisible();
  });

  it('displays the mapped invalid-email message', async () => {
    const { submit } = setup({ send: rejectWith(new Error('Invalid email address.')) });

    await submit('good@example.com');

    expect(await screen.findByText('Invalid email address.')).toBeVisible();
  });
});

function rejectWith(reason: unknown) {
  return async () => {
    throw reason;
  };
}

function setup({ send = async () => {} }: { send?: () => Promise<void> } = {}) {
  const session = fakeSession(signedInUser(), { verifyBeforeUpdateEmail: vi.fn(send) });
  render(ChangeEmail, { session });
  const user = userEvent.setup();

  const submit = async (email = 'new@example.com') => {
    await user.type(screen.getByLabelText('New Email Address'), email);
    await user.click(screen.getByRole('button', { name: 'Send Verification Link' }));
  };

  return { user, session, submit };
}
