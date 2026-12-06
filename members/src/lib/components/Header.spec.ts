import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { fakeMember } from '../testing/fake-member-store';
import { signedInUser } from '../testing/fake-session';
import Header from './Header.svelte';

describe('Header', () => {
  it('renders the brand title', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Doula Cooperative' })).toBeVisible();
  });

  it('does not show authenticated navigation when the user is not signed in', () => {
    setup({ isAuthenticated: false });

    expect(screen.queryByText('Membership')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit Profile' })).not.toBeInTheDocument();
  });

  it('shows the membership link when the user is signed in', () => {
    setup({ isAuthenticated: true });

    expect(screen.getByRole('link', { name: 'Membership' })).toBeVisible();
  });

  it('does not show the edit profile button when the email is not verified', () => {
    setup({ isAuthenticated: true, isEmailVerified: false, isMembershipActive: true });

    expect(screen.queryByRole('link', { name: 'Edit Profile' })).not.toBeInTheDocument();
  });

  it('does not show the edit profile button when the membership is not active', () => {
    setup({ isAuthenticated: true, isEmailVerified: true, isMembershipActive: false });

    expect(screen.queryByRole('link', { name: 'Edit Profile' })).not.toBeInTheDocument();
  });

  it('shows the edit profile button when the user has a profile', () => {
    setup({
      isAuthenticated: true,
      isEmailVerified: true,
      isMembershipActive: true,
      hasProfile: true,
    });

    const editLink = screen.getByRole('link', { name: 'Edit Profile' });
    expect(editLink).toBeVisible();
    expect(editLink).toHaveAttribute('href', '/profile');
  });

  it('shows the create profile button when the user has no profile', () => {
    setup({
      isAuthenticated: true,
      isEmailVerified: true,
      isMembershipActive: true,
      hasProfile: false,
    });

    const createLink = screen.getByRole('link', { name: 'Create Profile' });
    expect(createLink).toBeVisible();
    expect(createLink).toHaveAttribute('href', '/profile/create');
  });
});

function setup({
  isAuthenticated = false,
  isEmailVerified = false,
  isMembershipActive = false,
  hasProfile = false,
}: {
  isAuthenticated?: boolean;
  isEmailVerified?: boolean;
  isMembershipActive?: boolean;
  hasProfile?: boolean;
} = {}) {
  const user = isAuthenticated ? signedInUser({ emailVerified: isEmailVerified }) : null;
  const member = fakeMember({
    membershipActive: isMembershipActive,
    ...(hasProfile && { profileCreatedAt: new Date(), slug: 'test-slug' }),
  });
  render(Header, { user, member, pathname: '/' });
}
