import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MembershipApi, SlugAvailability } from '../api/membership-api';
import { FACEBOOK_GROUP_URL } from '../constants/urls';
import { fakeMemberStore } from '../testing/fake-member-store';
import { fakeSession, signedInUser } from '../testing/fake-session';
import type { Member } from '../types/member';
import Membership from './Membership.svelte';

describe('Membership', () => {
  describe('unauthenticated state', () => {
    it('should not show any content when user is not authenticated', () => {
      setup({ isAuthenticated: false });

      expect(screen.queryByText(/Welcome back/)).toBeNull();
      expect(screen.queryByRole('button', { name: 'Sign Out' })).toBeNull();
    });
  });

  describe('authenticated state', () => {
    it('should display welcome message with user display name', () => {
      setup({ isAuthenticated: true, userDisplayName: 'Jane Doe' });

      expect(screen.getByText('Welcome back, Jane Doe!')).toBeVisible();
    });

    it('should display welcome message with email when no display name', () => {
      setup({ isAuthenticated: true, userEmail: 'jane@example.com' });

      expect(screen.getByText('Welcome back, jane@example.com!')).toBeVisible();
    });

    it('should display welcome message with fallback when no display name or email', () => {
      setup({ isAuthenticated: true });

      expect(screen.getByText('Welcome back, User!')).toBeVisible();
    });

    it('should show loading state when user document is not yet available', () => {
      setup({ isAuthenticated: true, hasUserDocument: false });

      expect(screen.getByText('Loading membership information...')).toBeVisible();
    });

    it('should display account details section when user document is available', () => {
      setup({
        isAuthenticated: true,
        userDocument: {
          createdAt: new Date('2024-01-15T12:00:00Z'),
          email: 'jane@example.com',
          name: 'Jane Doe',
          subscriptionStart: new Date('2024-02-01T12:00:00Z'),
        },
        userEmailVerified: true,
      });

      expect(screen.getByText('Your Account Details')).toBeVisible();
    });

    it('should display user full name', () => {
      setup({ isAuthenticated: true, userDocument: { name: 'Jane Doe' } });

      expect(screen.getByText('Jane Doe')).toBeVisible();
    });

    it('should display account created date', () => {
      setup({
        isAuthenticated: true,
        userDocument: { createdAt: new Date('2024-01-15T12:00:00Z') },
      });

      expect(screen.getByText('January 15, 2024')).toBeVisible();
    });

    it('should display subscription start date', () => {
      setup({
        isAuthenticated: true,
        userDocument: {
          createdAt: new Date('2023-06-01T12:00:00Z'),
          subscriptionStart: new Date('2024-02-01T12:00:00Z'),
        },
      });

      expect(screen.getByText('February 1, 2024')).toBeVisible();
    });

    it('should display user email', () => {
      setup({ isAuthenticated: true, userDocument: { email: 'jane@example.com' } });

      expect(screen.getByText('jane@example.com')).toBeVisible();
      expect(screen.getByRole('link', { name: 'Change email address' })).toHaveAttribute(
        'href',
        '/change-email',
      );
    });

    it('should display email verified status when verified', () => {
      setup({ isAuthenticated: true, userEmailVerified: true });

      expect(screen.getByText('Yes')).toBeVisible();
    });

    it('should show email not verified when user email is not verified', () => {
      setup({ isAuthenticated: true, userEmailVerified: false });

      expect(screen.getByText('No')).toBeVisible();
    });

    it('should allow user to sign out', async () => {
      const { user, session, onSignedOut } = setup({ isAuthenticated: true });

      await user.click(screen.getByRole('button', { name: 'Sign Out' }));

      expect(session.signOut).toHaveBeenCalledOnce();
      expect(onSignedOut).toHaveBeenCalledOnce();
    });

    it('should not crash when sign out fails', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { user, onSignedOut } = setup({ isAuthenticated: true, signOutShouldFail: true });

      await user.click(screen.getByRole('button', { name: 'Sign Out' }));

      expect(consoleErrorSpy).toHaveBeenCalledWith('Sign out failed:', expect.any(Error));
      expect(onSignedOut).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Sign Out' })).toBeVisible();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('welcome name prompt', () => {
    const unnamedActiveMember: Partial<Member> = {
      membershipActive: true,
      profileApprovedAt: new Date(),
    };

    it('should show welcome prompt when member is active with no name and no slug', () => {
      setup({ isAuthenticated: true, userDocument: unnamedActiveMember });

      expect(screen.getByText('Welcome to the Rochester Doula Cooperative!')).toBeVisible();
      expect(
        screen.getByText(/To get started with your membership, please enter your full name/),
      ).toBeVisible();
      expect(screen.getByLabelText('Full Name')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Save Name' })).toBeVisible();
    });

    it('should not show welcome prompt when member has a name', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: true, name: 'Jane Doe' } });

      expect(screen.queryByText('Welcome to the Rochester Doula Cooperative!')).toBeNull();
    });

    it('should not show welcome prompt when membership is not active', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: false } });

      expect(screen.queryByText('Welcome to the Rochester Doula Cooperative!')).toBeNull();
    });

    it('should not show welcome prompt when member already has a slug', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: true, slug: 'jane-doe' } });

      expect(screen.queryByText('Welcome to the Rochester Doula Cooperative!')).toBeNull();
    });

    it('should disable save button when name input is empty', () => {
      setup({ isAuthenticated: true, userDocument: unnamedActiveMember });

      expect(screen.getByRole('button', { name: 'Save Name' })).toBeDisabled();
    });

    it('should keep save button disabled when name is only whitespace', async () => {
      const { user } = setup({ isAuthenticated: true, userDocument: unnamedActiveMember });

      await user.type(screen.getByLabelText('Full Name'), ' '.repeat(3));

      expect(screen.getByRole('button', { name: 'Save Name' })).toBeDisabled();
    });

    it('should enable save button when name is entered', async () => {
      const { user } = setup({ isAuthenticated: true, userDocument: unnamedActiveMember });

      await user.type(screen.getByLabelText('Full Name'), 'Jane Doe');

      expect(screen.getByRole('button', { name: 'Save Name' })).toBeEnabled();
    });

    it('should call updateMemberName when save is clicked', async () => {
      const { user, api, member } = setup({
        isAuthenticated: true,
        userDocument: unnamedActiveMember,
      });

      await user.type(screen.getByLabelText('Full Name'), 'Jane Doe');
      await user.click(screen.getByRole('button', { name: 'Save Name' }));

      expect(api.updateMemberName).toHaveBeenCalledWith('Jane Doe');
      await waitFor(() => {
        expect(member.reload).toHaveBeenCalledOnce();
      });
    });

    it('should trim whitespace from name before sending to service', async () => {
      const { user, api } = setup({ isAuthenticated: true, userDocument: unnamedActiveMember });

      await user.type(screen.getByLabelText('Full Name'), '  Jane Doe  ');
      await user.click(screen.getByRole('button', { name: 'Save Name' }));

      expect(api.updateMemberName).toHaveBeenCalledWith('Jane Doe');
    });

    it('should show error message when name update fails', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { user, member } = setup({
        isAuthenticated: true,
        userDocument: unnamedActiveMember,
        updateMemberNameShouldFail: true,
      });

      await user.type(screen.getByLabelText('Full Name'), 'Jane Doe');
      await user.click(screen.getByRole('button', { name: 'Save Name' }));

      expect(await screen.findByText('Failed to save name')).toBeVisible();
      expect(member.reload).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should not show create profile banner when name is missing', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: true } });

      expect(screen.queryByText('Create Your Doula Profile')).toBeNull();
    });

    it('should show welcome prompt when active member name is missing', () => {
      setup({ isAuthenticated: true, userDocument: unnamedActiveMember });

      expect(screen.getByText('Welcome to the Rochester Doula Cooperative!')).toBeVisible();
    });

    it('should show create profile banner when active member has a name', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: true, name: 'Jane Doe' } });

      expect(screen.getByText('Create Your Doula Profile')).toBeVisible();
      expect(screen.getByText(/active membership\./)).toBeVisible();
    });
  });

  describe('create profile - unowned profile match', () => {
    const matchedUserDocument: Partial<Member> = {
      membershipActive: true,
      name: 'Megan Stavalone',
    };
    const unownedMatch = { slug: 'megan-stavalone', title: 'Megan Stavalone' };

    it('should show an "is this you?" prompt when the name matches an unowned profile', async () => {
      const { user } = setup({
        isAuthenticated: true,
        userDocument: matchedUserDocument,
        checkSlugAvailabilityResult: { taken: true, unownedMatch },
      });

      await user.click(screen.getByRole('button', { name: 'Create Profile' }));

      expect(await screen.findByText(/Is this you\?/)).toBeVisible();
    });

    it('should request a profile link and show a confirmation when confirmed', async () => {
      const { user, api, onOpenProfileWizard } = setup({
        isAuthenticated: true,
        userDocument: matchedUserDocument,
        checkSlugAvailabilityResult: { taken: true, unownedMatch },
      });

      await user.click(screen.getByRole('button', { name: 'Create Profile' }));
      await user.click(await screen.findByRole('button', { name: "Yes, that's me" }));

      await waitFor(() => {
        expect(api.requestProfileLink).toHaveBeenCalledWith('megan-stavalone');
      });
      expect(await screen.findByText(/asked an admin to link your existing profile/)).toBeVisible();
      expect(api.updateMemberSlug).not.toHaveBeenCalled();
      expect(onOpenProfileWizard).not.toHaveBeenCalled();
    });

    it('should proceed with slug deduplication when declined', async () => {
      // Consistent with checkSlugAvailabilityResult: the base slug is taken
      // (by the unowned match itself), so dedup must walk to "-2".
      const { user, api, member, onOpenProfileWizard } = setup({
        isAuthenticated: true,
        userDocument: matchedUserDocument,
        checkSlugAvailabilityResult: { taken: true, unownedMatch },
        checkSlugExistsTakenSlugs: ['megan-stavalone'],
      });

      await user.click(screen.getByRole('button', { name: 'Create Profile' }));
      await user.click(await screen.findByRole('button', { name: "No, that's not me" }));

      await waitFor(() => {
        expect(api.updateMemberSlug).toHaveBeenCalledWith('megan-stavalone-2');
      });
      expect(api.requestProfileLink).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(onOpenProfileWizard).toHaveBeenCalledOnce();
      });
      expect(member.reload).toHaveBeenCalledOnce();
    });

    it('only closes the prompt on Escape, without creating a profile', async () => {
      const { user, api } = setup({
        isAuthenticated: true,
        userDocument: matchedUserDocument,
        checkSlugAvailabilityResult: { taken: true, unownedMatch },
      });

      await user.click(screen.getByRole('button', { name: 'Create Profile' }));
      const dialog = screen.getByRole('dialog', { name: 'Is this your profile?' });
      await waitFor(() => {
        expect(dialog).toHaveAttribute('open');
      });
      dialog.dispatchEvent(new Event('cancel', { cancelable: true }));

      await waitFor(() => {
        expect(dialog).not.toHaveAttribute('open');
      });
      expect(api.checkSlugExists).not.toHaveBeenCalled();
      expect(api.updateMemberSlug).not.toHaveBeenCalled();
      expect(api.requestProfileLink).not.toHaveBeenCalled();
    });

    it('should show an error message when the link request fails', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { user } = setup({
        isAuthenticated: true,
        userDocument: matchedUserDocument,
        checkSlugAvailabilityResult: { taken: true, unownedMatch },
        requestProfileLinkShouldFail: true,
      });

      await user.click(screen.getByRole('button', { name: 'Create Profile' }));
      await user.click(await screen.findByRole('button', { name: "Yes, that's me" }));

      expect(await screen.findByText('Failed to request profile link')).toBeVisible();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('cancel membership', () => {
    const activeStripeMember: Partial<Member> = {
      membershipActive: true,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: 'active',
      lastPayment: new Date(),
    };

    it('should show cancel button for active Stripe members', () => {
      setup({ isAuthenticated: true, userDocument: activeStripeMember });

      expect(screen.getByRole('button', { name: 'Cancel Membership' })).toBeVisible();
    });

    it('should not show cancel button for members without Stripe subscription ID', () => {
      setup({
        isAuthenticated: true,
        userDocument: {
          membershipActive: true,
          stripeCustomerId: 'cus_123',
          lastPayment: new Date(),
        },
      });

      expect(screen.queryByRole('button', { name: 'Cancel Membership' })).toBeNull();
    });

    it('should not show cancel button for members without Stripe customer ID', () => {
      setup({
        isAuthenticated: true,
        userDocument: { membershipActive: true, lastPayment: new Date() },
      });

      expect(screen.queryByRole('button', { name: 'Cancel Membership' })).toBeNull();
    });

    it('should not show cancel button when subscription is already canceled', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...activeStripeMember, subscriptionStatus: 'canceled' },
      });

      expect(screen.queryByRole('button', { name: 'Cancel Membership' })).toBeNull();
    });

    it('should not show cancel button when subscription is refunded', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...activeStripeMember, subscriptionStatus: 'refunded' },
      });

      expect(screen.queryByRole('button', { name: 'Cancel Membership' })).toBeNull();
    });

    it('should not show cancel button when membership is inactive', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...activeStripeMember, membershipActive: false },
      });

      expect(screen.queryByRole('button', { name: 'Cancel Membership' })).toBeNull();
    });

    it('should show cancellation notice when subscription status is canceled', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...activeStripeMember, subscriptionStatus: 'canceled' },
      });

      expect(
        screen.getByText(
          /Membership cancellation scheduled.*remain an active member until your current billing period ends/,
        ),
      ).toBeVisible();
    });

    it('should call cancelMembership when confirmed', async () => {
      const { user, api, member } = setup({
        isAuthenticated: true,
        userDocument: activeStripeMember,
      });

      await user.click(screen.getByRole('button', { name: 'Cancel Membership' }));
      // Confirm in the dialog
      await user.click(screen.getAllByRole('button', { name: 'Cancel Membership' }).at(-1)!);

      expect(api.cancelMembership).toHaveBeenCalledOnce();
      await waitFor(() => {
        expect(member.reload).toHaveBeenCalledOnce();
      });
    });

    it('should show error message when cancellation fails', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { user, member } = setup({
        isAuthenticated: true,
        userDocument: activeStripeMember,
        cancelMembershipShouldFail: true,
      });

      await user.click(screen.getByRole('button', { name: 'Cancel Membership' }));
      // Confirm in the dialog
      await user.click(screen.getAllByRole('button', { name: 'Cancel Membership' }).at(-1)!);

      expect(await screen.findByText('Failed to cancel membership')).toBeVisible();
      expect(member.reload).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('newsletter preference', () => {
    it('subscribes when toggled and reloads the member', async () => {
      const { user, api, member } = setup({
        isAuthenticated: true,
        userDocument: { newsletterSubscribed: false },
      });

      await user.click(screen.getByRole('checkbox', { name: /Not subscribed/ }));

      expect(api.updateNewsletterPreference).toHaveBeenCalledWith(true);
      await waitFor(() => {
        expect(member.reload).toHaveBeenCalledOnce();
      });
    });
  });

  describe('member community card', () => {
    it('should show Facebook group card when membership is active', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: true, name: 'Jane Doe' } });

      expect(screen.getByText('Member Community')).toBeVisible();
      expect(
        screen.getByText(
          'Connect with your fellow cooperative members in our private Facebook group.',
        ),
      ).toBeVisible();
      expect(screen.getByRole('link', { name: 'Join the Facebook Group' })).toBeVisible();
    });

    it('should not show Facebook group card when membership is inactive', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: false, name: 'Jane Doe' } });

      expect(screen.queryByText('Member Community')).toBeNull();
    });

    it('should have correct URL, target, and rel attributes on Facebook group link', () => {
      setup({ isAuthenticated: true, userDocument: { membershipActive: true, name: 'Jane Doe' } });

      const link = screen.getByRole('link', { name: 'Join the Facebook Group' });
      expect(link).toHaveAttribute('href', FACEBOOK_GROUP_URL);
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });

  describe('referrals card', () => {
    const activeStripeMember: Partial<Member> = {
      membershipActive: true,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: 'active',
    };

    it('shows referrals link when the API says the Referral Portal is available', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...activeStripeMember, referralPortalAvailable: true },
      });

      expect(screen.getByRole('link', { name: 'View Referrals' })).toHaveAttribute(
        'href',
        '/referrals',
      );
    });

    it('hides referrals link for an active member while the Referral Portal is unavailable', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...activeStripeMember, referralPortalAvailable: false },
      });

      expect(screen.queryByRole('link', { name: 'View Referrals' })).toBeNull();
    });

    it('hides referrals link when the API omits availability', () => {
      setup({ isAuthenticated: true, userDocument: activeStripeMember });

      expect(screen.queryByRole('link', { name: 'View Referrals' })).toBeNull();
    });

    it('shows referrals link for an Admin without a Stripe membership when available', () => {
      setup({
        isAuthenticated: true,
        userDocument: {
          email: 'webmaster@example.com',
          uid: 'admin123',
          isAdmin: true,
          referralPortalAvailable: true,
        },
      });

      expect(screen.getByRole('link', { name: 'View Referrals' })).toBeVisible();
    });
  });

  describe('referral emails toggle', () => {
    const availableMember: Partial<Member> = {
      membershipActive: true,
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      subscriptionStatus: 'active',
      referralPortalAvailable: true,
    };

    it('is on by default when the member never changed it', () => {
      setup({ isAuthenticated: true, userDocument: availableMember });

      expect(screen.getByRole('switch', { name: 'Email me new referrals' })).toBeChecked();
    });

    it('is off when the member opted out', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...availableMember, referralNotificationsEnabled: false },
      });

      expect(screen.getByRole('switch', { name: 'Email me new referrals' })).not.toBeChecked();
    });

    it('is hidden while the Referral Portal is unavailable', () => {
      setup({
        isAuthenticated: true,
        userDocument: { ...availableMember, referralPortalAvailable: false },
      });

      expect(screen.queryByRole('switch', { name: 'Email me new referrals' })).toBeNull();
    });

    it('turns referral emails off when toggled', async () => {
      const { user, api, member } = setup({ isAuthenticated: true, userDocument: availableMember });

      await user.click(screen.getByRole('switch', { name: 'Email me new referrals' }));

      expect(api.updateReferralNotifications).toHaveBeenCalledWith(false);
      await waitFor(() => {
        expect(member.reload).toHaveBeenCalledOnce();
      });
    });

    it('turns referral emails back on when toggled', async () => {
      const { user, api } = setup({
        isAuthenticated: true,
        userDocument: { ...availableMember, referralNotificationsEnabled: false },
      });

      await user.click(screen.getByRole('switch', { name: 'Email me new referrals' }));

      expect(api.updateReferralNotifications).toHaveBeenCalledWith(true);
    });

    it('shows an error and keeps the saved state when saving fails', async () => {
      const { user, member } = setup({
        isAuthenticated: true,
        userDocument: availableMember,
        updateReferralNotificationsShouldFail: true,
      });

      const toggle = screen.getByRole('switch', { name: 'Email me new referrals' });
      await user.click(toggle);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Unable to update referral emails. Please try again.',
      );
      expect(toggle).toBeChecked();
      expect(member.reload).not.toHaveBeenCalled();
    });
  });
});

function setup({
  isAuthenticated = false,
  userDisplayName,
  userEmail,
  userEmailVerified = false,
  hasUserDocument = true,
  userDocument = {},
  signOutShouldFail = false,
  updateMemberNameShouldFail = false,
  cancelMembershipShouldFail = false,
  checkSlugAvailabilityResult = { taken: false },
  checkSlugExistsTakenSlugs = [],
  requestProfileLinkShouldFail = false,
  updateReferralNotificationsShouldFail = false,
}: {
  isAuthenticated?: boolean;
  userDisplayName?: string;
  userEmail?: string;
  userEmailVerified?: boolean;
  hasUserDocument?: boolean;
  userDocument?: Partial<Member>;
  signOutShouldFail?: boolean;
  updateMemberNameShouldFail?: boolean;
  cancelMembershipShouldFail?: boolean;
  checkSlugAvailabilityResult?: SlugAvailability;
  checkSlugExistsTakenSlugs?: string[];
  requestProfileLinkShouldFail?: boolean;
  updateReferralNotificationsShouldFail?: boolean;
} = {}) {
  const signedIn = isAuthenticated
    ? signedInUser({
        uid: 'test-uid',
        email: userEmail ?? null,
        emailVerified: userEmailVerified,
        displayName: userDisplayName ?? null,
      })
    : null;

  const value: Member | undefined = hasUserDocument
    ? {
        createdAt: new Date(),
        email: userEmail ?? 'test@example.com',
        uid: 'test-uid',
        isAdmin: false,
        ...userDocument,
      }
    : undefined;

  // value goes in after: fakeMemberStore defaults an undefined value to a member.
  const member = { ...fakeMemberStore({ user: signedIn }), value };

  const session = fakeSession(signedIn, {
    signOut: signOutShouldFail
      ? vi.fn().mockRejectedValue(new Error('Sign out failed'))
      : vi.fn().mockResolvedValue(undefined),
  });

  function settles(shouldFail: boolean, message: string) {
    return shouldFail
      ? vi.fn().mockRejectedValue(new Error(message))
      : vi.fn().mockResolvedValue(undefined);
  }

  const api = {
    getMember: vi.fn().mockResolvedValue(value),
    checkSlugExists: vi.fn((slug: string) =>
      Promise.resolve(checkSlugExistsTakenSlugs.includes(slug)),
    ),
    checkSlugAvailability: vi.fn().mockResolvedValue(checkSlugAvailabilityResult),
    requestProfileLink: settles(requestProfileLinkShouldFail, 'Failed to request profile link'),
    updateMemberSlug: vi.fn().mockResolvedValue(undefined),
    updateNewsletterPreference: vi.fn().mockResolvedValue(undefined),
    updateReferralNotifications: settles(
      updateReferralNotificationsShouldFail,
      'Unable to update referral emails. Please try again.',
    ),
    updateMemberName: settles(updateMemberNameShouldFail, 'Failed to save name'),
    cancelMembership: settles(cancelMembershipShouldFail, 'Failed to cancel membership'),
    verifyEmail: vi.fn().mockResolvedValue(undefined),
    syncAuthEmailToMember: vi.fn().mockResolvedValue(undefined),
  } satisfies MembershipApi;

  const onSignedOut = vi.fn();
  const onOpenProfileWizard = vi.fn();

  render(Membership, { member, api, session, onSignedOut, onOpenProfileWizard });

  // Set up userEvent after render.
  const user = userEvent.setup();

  return { user, api, member, session, onSignedOut, onOpenProfileWizard };
}
