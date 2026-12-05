import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SignedInUser } from '../session/session';
import { fakeSession } from '../testing/fake-session';
import SignIn from './SignIn.svelte';

describe('SignIn', () => {
  it('renders the sign in form', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Admin Portal' })).toBeVisible();
    expect(screen.getByLabelText('Email Address')).toBeVisible();
    expect(screen.getByLabelText('Password')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Forgot your password?' })).toBeVisible();
  });

  it('explains a guard redirect when message is unauthorized', () => {
    setup({ message: 'unauthorized' });

    expect(
      screen.getByText(
        'Access denied. You must be signed in with an administrator account to view that page.',
      ),
    ).toBeVisible();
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

  it('enables submit only when the form is valid', async () => {
    const { user } = setup();
    const submit = screen.getByRole('button', { name: 'Sign In' });

    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText('Email Address'), 'admin@example.com');
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText('Password'), 'password123');
    expect(submit).toBeEnabled();
  });

  it('signs an admin in and moves on', async () => {
    const { user, session, onSignedIn } = setup({ isAdmin: true });

    await signIn(user, 'admin@example.com');

    expect(session.signIn).toHaveBeenCalledWith('admin@example.com', 'password123');
    expect(onSignedIn).toHaveBeenCalledOnce();
  });

  it('signs a non-admin back out and explains why', async () => {
    const { user, session, onSignedIn } = setup({ isAdmin: false });

    await signIn(user, 'nonadmin@example.com');

    expect(session.signOut).toHaveBeenCalledOnce();
    expect(onSignedIn).not.toHaveBeenCalled();
    expect(
      await screen.findByText('Access denied. This portal is for cooperative administrators only.'),
    ).toBeVisible();
  });

  it('shows the error when authentication fails', async () => {
    const { user } = setup({ signInError: new Error('Invalid email or password.') });

    await signIn(user, 'wrong@example.com');

    expect(await screen.findByText('Invalid email or password.')).toBeVisible();
  });
});

async function signIn(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(screen.getByLabelText('Email Address'), email);
  await user.type(screen.getByLabelText('Password'), 'password123');
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
}

function setup({
  isAdmin = true,
  signInError,
  message,
}: { isAdmin?: boolean; signInError?: Error; message?: string } = {}) {
  const signedIn: SignedInUser = { uid: 'u-1', email: 'admin@example.com', isAdmin };
  const session = fakeSession(null, {
    signIn: vi.fn(async () => {
      if (signInError) throw signInError;
      return signedIn;
    }),
  });
  const onSignedIn = vi.fn();
  render(SignIn, { session, message, onSignedIn });
  const user = userEvent.setup();
  return { user, session, onSignedIn };
}
