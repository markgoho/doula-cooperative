import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { membersApi } from '../api/members-api';
import type { ApiMemberResponse } from '../api-types/api-member-response';
import type { UnlinkedProfile } from '../types/admin.types';
import { fakeRequest } from '../testing/fake-request';
import MemberDetail from './MemberDetail.svelte';

const UID = 'test-uid-123';
const MEMBER_PATH = `/api/admin/members/${UID}`;
const SEARCH_DEBOUNCE_DELAY = 300;

describe('MemberDetail', () => {
  describe('account information', () => {
    it('shows a loading state until the member arrives', async () => {
      const { resolveMember } = setup({ keepLoading: true });

      expect(screen.getByText('Loading details...')).toBeVisible();

      resolveMember(createMember());
      expect(await screen.findByLabelText('Email:')).toHaveTextContent('test@example.com');
      expect(screen.queryByText('Loading details...')).toBeNull();
    });

    it('shows the account details', async () => {
      setup();

      expect(screen.getByRole('heading', { name: 'Member Details', level: 1 })).toBeVisible();
      expect(await screen.findByLabelText('Name:')).toHaveTextContent('Test User');
      expect(screen.getByLabelText('Email:')).toHaveTextContent('test@example.com');
      expect(screen.getByLabelText('UID:')).toHaveTextContent(UID);
    });

    it('shows a dash when the member has no name', async () => {
      setup({ member: createMember({ name: undefined }) });

      expect(await screen.findByLabelText('Name:')).toHaveTextContent('—');
    });

    it('shows the formatted account creation date', async () => {
      setup({ member: createMember({ createdAt: '2024-03-15T14:30:00.000Z' }) });

      expect(await screen.findByLabelText('Account Created:')).toHaveTextContent(
        /^Mar 15, 2024 \d{1,2}:\d{2} [AP]M$/,
      );
    });

    it('shows Active for an active membership', async () => {
      setup({ member: createMember({ membershipActive: true }) });

      expect(await screen.findByLabelText('Membership:')).toHaveTextContent('Active');
    });

    it('shows Inactive for an inactive membership', async () => {
      setup({ member: createMember({ membershipActive: false }) });

      expect(await screen.findByLabelText('Membership:')).toHaveTextContent('Inactive');
    });

    it('shows when the profile was approved', async () => {
      setup({ member: createMember({ profileApprovedAt: '2024-03-15T14:30:00.000Z' }) });

      expect(await screen.findByText(/Approved on Mar 15, 2024/)).toBeVisible();
    });

    it('shows a profile that is not approved', async () => {
      setup();

      expect(await screen.findByText('Not approved')).toBeVisible();
    });

    it('shows the subscription dates', async () => {
      setup({
        member: createMember({
          subscriptionStart: '2024-01-15T12:00:00.000Z',
          membershipExpiresAt: '2025-01-15T12:00:00.000Z',
        }),
      });

      expect(await screen.findByText('Jan 15, 2024')).toBeVisible();
      expect(screen.getByText('Jan 15, 2025')).toBeVisible();
    });

    it('shows dashes when the subscription dates are missing', async () => {
      setup({
        member: createMember({ subscriptionStart: undefined, membershipExpiresAt: undefined }),
      });

      await screen.findByText('Subscription Start:');
      expect(screen.getAllByText('—')).toHaveLength(2);
    });

    it('shows the Stripe details and a warning for a Stripe customer', async () => {
      setup({
        member: createMember({
          stripeCustomerId: 'cus_123',
          stripeSubscriptionId: 'sub_456',
          subscriptionStatus: 'active',
        }),
      });

      expect(await screen.findByText('cus_123')).toBeVisible();
      expect(screen.getByText('sub_456')).toBeVisible();
      expect(screen.getByText(/This membership is managed by Stripe/)).toBeVisible();
    });

    it('hides the Stripe details for a member without Stripe', async () => {
      setup();

      await screen.findByText('Subscription Start:');
      expect(screen.queryByText('Stripe Customer ID:')).toBeNull();
      expect(screen.queryByText(/This membership is managed by Stripe/)).toBeNull();
    });

    it('shows an error when the member fails to load', async () => {
      setup({ routes: { [`GET ${MEMBER_PATH}`]: new Error('boom') } });

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Failed to load member details. Please try again.',
      );
    });
  });

  describe('Referral Coordinator', () => {
    it('shows a member who is not a Referral Coordinator', async () => {
      setup({ member: createMember({ isReferralCoordinator: false }) });

      expect(await screen.findByLabelText('Referral Coordinator:')).toHaveTextContent('No');
      expect(screen.getByRole('button', { name: 'Grant Referral Coordinator' })).toBeVisible();
    });

    it('shows a member who is a Referral Coordinator', async () => {
      setup({ member: createMember({ isReferralCoordinator: true }) });

      expect(await screen.findByLabelText('Referral Coordinator:')).toHaveTextContent('Yes');
      expect(screen.getByRole('button', { name: 'Revoke Referral Coordinator' })).toBeVisible();
    });

    it('grants the role', async () => {
      const { user, request } = setup({
        member: createMember({ isReferralCoordinator: false }),
        routes: { [`PATCH ${MEMBER_PATH}/claims`]: { success: true, uid: UID } },
      });

      await user.click(await screen.findByRole('button', { name: 'Grant Referral Coordinator' }));

      expect(await screen.findByText('Referral Coordinator role granted')).toBeVisible();
      expect(request).toHaveBeenCalledWith('PATCH', `${MEMBER_PATH}/claims`, {
        referralCoordinator: true,
      });
    });

    it('revokes the role', async () => {
      const { user, request } = setup({
        member: createMember({ isReferralCoordinator: true }),
        routes: { [`PATCH ${MEMBER_PATH}/claims`]: { success: true, uid: UID } },
      });

      await user.click(await screen.findByRole('button', { name: 'Revoke Referral Coordinator' }));

      expect(await screen.findByText('Referral Coordinator role revoked')).toBeVisible();
      expect(request).toHaveBeenCalledWith('PATCH', `${MEMBER_PATH}/claims`, {
        referralCoordinator: false,
      });
    });

    it('shows an error when the change fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        member: createMember({ isReferralCoordinator: false }),
        routes: { [`PATCH ${MEMBER_PATH}/claims`]: new Error('Failed') },
      });

      await user.click(await screen.findByRole('button', { name: 'Grant Referral Coordinator' }));

      expect(
        await screen.findByText('Failed to grant the Referral Coordinator role.'),
      ).toBeVisible();
    });
  });

  describe('membership actions', () => {
    it('offers Activate Membership for an inactive member', async () => {
      setup({ member: createMember({ membershipActive: false }) });

      expect(await screen.findByRole('button', { name: 'Activate Membership' })).toBeVisible();
    });

    it('offers Cancel Membership for an active member', async () => {
      setup({ member: createMember({ membershipActive: true }) });

      expect(await screen.findByRole('button', { name: 'Cancel Membership' })).toBeVisible();
    });

    it('activates the membership after the admin confirms', async () => {
      const { user, request } = setup({
        routes: { [`POST ${MEMBER_PATH}/membership/activate`]: { success: true } },
      });

      await user.click(await screen.findByRole('button', { name: 'Activate Membership' }));
      expect(screen.getByRole('dialog')).toHaveTextContent(
        'Are you sure you want to activate this membership?',
      );
      await user.click(screen.getByRole('button', { name: 'Activate' }));

      expect(await screen.findByText('Membership activated successfully')).toBeVisible();
      expect(request).toHaveBeenCalledWith('POST', `${MEMBER_PATH}/membership/activate`, {});
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('shows an error when activation fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        routes: { [`POST ${MEMBER_PATH}/membership/activate`]: new Error('Failed') },
      });

      await user.click(await screen.findByRole('button', { name: 'Activate Membership' }));
      await user.click(screen.getByRole('button', { name: 'Activate' }));

      expect(await screen.findByText('Failed to activate membership.')).toBeVisible();
    });

    it('does not activate when the admin cancels the confirmation', async () => {
      const { user, request } = setup();

      await user.click(await screen.findByRole('button', { name: 'Activate Membership' }));
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.queryByText('Membership activated successfully')).toBeNull();
      expect(request).not.toHaveBeenCalledWith(
        'POST',
        `${MEMBER_PATH}/membership/activate`,
        expect.anything(),
      );
    });

    it('schedules a cancellation after the admin confirms', async () => {
      const { user } = setup({
        member: createMember({ membershipActive: true }),
        routes: { [`POST ${MEMBER_PATH}/membership/cancel`]: { success: true } },
      });

      await user.click(await screen.findByRole('button', { name: 'Cancel Membership' }));
      await user.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel Membership' }),
      );

      expect(await screen.findByText('Membership cancellation scheduled')).toBeVisible();
    });

    it('offers a refund within 30 days of a Stripe subscription start', async () => {
      setup({
        member: createMember({
          membershipActive: true,
          stripeCustomerId: 'cus_123',
          subscriptionStart: new Date().toISOString(),
        }),
      });

      expect(await screen.findByRole('button', { name: 'Refund Membership' })).toBeVisible();
    });

    it('explains that the refund window has expired', async () => {
      setup({
        member: createMember({
          membershipActive: true,
          stripeCustomerId: 'cus_123',
          subscriptionStart: '2024-01-01T00:00:00.000Z',
        }),
      });

      expect(
        await screen.findByText('Refund window has expired (30 days from subscription start).'),
      ).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Refund Membership' })).toBeNull();
    });
  });

  describe('clean slate delete', () => {
    it('is offered for a non-admin member', async () => {
      setup({ member: createMember({ isAdmin: false }) });

      expect(await screen.findByRole('button', { name: 'Clean Slate Delete' })).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Clean Slate Delete', level: 3 })).toBeVisible();
    });

    it('is not offered for an admin', async () => {
      setup({ member: createMember({ isAdmin: true }) });

      expect(await screen.findByRole('heading', { name: 'Admin Account' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Clean Slate Delete' })).toBeNull();
    });

    it('asks the admin to confirm', async () => {
      const { user } = setup();

      await user.click(await screen.findByRole('button', { name: 'Clean Slate Delete' }));

      expect(
        screen.getByText(/This will completely remove the user from ALL systems/),
      ).toBeVisible();
    });

    it('shows an error when the delete fails', async () => {
      silenceConsoleErrors();
      const { user, onDeleted } = setup({
        routes: { [`POST ${MEMBER_PATH}/clean-slate`]: new Error('Failed') },
      });

      await confirmCleanSlateDelete(user);

      expect(await screen.findByText('Failed to perform clean slate delete.')).toBeVisible();
      expect(onDeleted).not.toHaveBeenCalled();
    });

    it('goes back to the members list after a successful delete', async () => {
      const { user, request, onDeleted } = setup({
        routes: {
          [`POST ${MEMBER_PATH}/clean-slate`]: {
            success: true,
            deletedUid: UID,
            memberDocumentDeleted: true,
            authUserDeleted: true,
          },
        },
      });

      await confirmCleanSlateDelete(user);

      await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
      expect(request).toHaveBeenCalledWith('POST', `${MEMBER_PATH}/clean-slate`, {});
    });
  });

  describe('profile', () => {
    it('stays lazy until the admin loads the profile status', async () => {
      const { request } = setup();

      expect(await screen.findByRole('button', { name: 'Load Profile Status' })).toBeVisible();
      expect(screen.queryByRole('link', { name: 'Edit Profile' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Publish Profile' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Unpublish Profile' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Delete Draft Profile' })).toBeNull();
      expect(request).not.toHaveBeenCalledWith('GET', `${MEMBER_PATH}/profile`);
    });

    it('shows the slug and approval state before the profile loads', async () => {
      setup({ member: createMember({ profileApprovedAt: '2024-03-15T14:30:00.000Z' }) });

      expect(await screen.findByText('test-slug')).toBeVisible();
      expect(screen.getByText(/Approved on Mar 15, 2024/)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Load Profile Status' })).toBeVisible();
    });

    it('links to the public profile', async () => {
      setup();

      const hasProfile = (await screen.findByText('Has Profile:'))
        .nextElementSibling as HTMLElement;
      expect(within(hasProfile).getByRole('link', { name: 'View Profile' })).toHaveAttribute(
        'href',
        'https://doulacooperative.com/doulas/test-slug',
      );
    });

    it('does not offer to load the status for a member with only a reserved slug', async () => {
      setup({ member: createMember({ profileCreatedAt: undefined }) });

      expect(await screen.findByText('No', { selector: 'dd' })).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Profile' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Load Profile Status' })).toBeNull();
    });

    it('shows a draft profile with publish and delete actions', async () => {
      const { user } = setup({ profileDraft: true });

      await user.click(await screen.findByRole('button', { name: 'Load Profile Status' }));

      expect(await screen.findByText('Draft (Unpublished)')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Publish Profile' })).toBeVisible();
      expect(screen.getByRole('button', { name: 'Delete Draft Profile' })).toBeVisible();
      expect(screen.getByRole('link', { name: 'Edit Profile' })).toHaveAttribute(
        'href',
        `/members/${UID}/profile/edit`,
      );
    });

    it('shows a published profile with an unpublish action', async () => {
      const { user } = setup({ profileDraft: false });

      await user.click(await screen.findByRole('button', { name: 'Load Profile Status' }));

      expect(await screen.findByText('Published')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Unpublish Profile' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Delete Draft Profile' })).toBeNull();
    });

    it('publishes a draft profile after the admin confirms', async () => {
      const { user } = setup({
        profileDraft: true,
        routes: {
          [`POST ${MEMBER_PATH}/profile/toggle-draft`]: {
            success: true,
            slug: 'test-slug',
            draft: false,
          },
        },
      });

      await user.click(await screen.findByRole('button', { name: 'Load Profile Status' }));
      await user.click(await screen.findByRole('button', { name: 'Publish Profile' }));
      expect(
        screen.getByText(/This will publish the profile, making it visible on the public website/),
      ).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Publish' }));

      expect(await screen.findByText('Profile published successfully')).toBeVisible();
    });

    it('shows an error when publishing fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        profileDraft: true,
        routes: { [`POST ${MEMBER_PATH}/profile/toggle-draft`]: new Error('Failed') },
      });

      await user.click(await screen.findByRole('button', { name: 'Load Profile Status' }));
      await user.click(await screen.findByRole('button', { name: 'Publish Profile' }));
      await user.click(screen.getByRole('button', { name: 'Publish' }));

      expect(await screen.findByText('Failed to toggle profile draft status.')).toBeVisible();
    });

    it('deletes a draft profile after the admin confirms', async () => {
      const { user } = setup({
        profileDraft: true,
        routes: {
          [`POST ${MEMBER_PATH}/profile/delete-draft`]: {
            success: true,
            slug: 'test-slug',
            profileDeleted: true,
            profileImageDeleted: true,
            memberUpdated: true,
          },
        },
      });

      await user.click(await screen.findByRole('button', { name: 'Load Profile Status' }));
      await user.click(await screen.findByRole('button', { name: 'Delete Draft Profile' }));
      await user.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Draft Profile' }),
      );

      expect(
        await screen.findByText(
          'Draft profile deleted successfully. You can now link an existing profile.',
        ),
      ).toBeVisible();
    });

    it('offers a retry when the profile fails to load', async () => {
      silenceConsoleErrors();
      let calls = 0;
      const { user } = setup({
        routes: {
          [`GET ${MEMBER_PATH}/profile`]: () => {
            calls++;
            if (calls === 1) throw new Error('Failed');
            return profileResponse(false);
          },
        },
      });

      await user.click(await screen.findByRole('button', { name: 'Load Profile Status' }));
      expect(
        await screen.findByText('Failed to load profile content. Please try again.'),
      ).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText('Published')).toBeVisible();
    });
  });

  describe('link existing profile', () => {
    it('is offered, with the approval note, for a member without a slug', async () => {
      await setupUnlinked({ member: createMemberWithoutSlug({ membershipActive: false }) });

      expect(await screen.findByRole('heading', { name: 'Link Existing Profile' })).toBeVisible();
      expect(
        screen.getByText(
          'Linking an existing profile will also approve this member to edit that profile.',
        ),
      ).toBeVisible();
      expect(screen.getByText('Not approved')).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Profile' })).toBeNull();
    });

    it('is not offered for a member who already has a slug', async () => {
      const { request } = setup();

      await screen.findByText('test-slug');
      expect(screen.queryByRole('heading', { name: 'Link Existing Profile' })).toBeNull();
      expect(request).not.toHaveBeenCalledWith('GET', '/api/admin/members/unlinked-profiles');
    });

    it('says so when there are no unlinked profiles', async () => {
      await setupUnlinked({ unlinkedProfiles: [] });

      expect(await screen.findByText('No unlinked profiles are available.')).toBeVisible();
      expect(screen.queryByLabelText('Search profiles')).toBeNull();
    });

    it('prefills the search with the member email and shows the matches', async () => {
      await setupUnlinked({
        unlinkedProfiles: [
          unlinkedProfile(),
          unlinkedProfile({
            slug: 'other-doula',
            title: 'Other Doula',
            email: 'other@example.com',
          }),
        ],
      });

      expect(await screen.findByLabelText('Search profiles')).toHaveValue('test@example.com');
      expect(await screen.findByText('1 of 2 profiles')).toBeVisible();
      expect(screen.getByRole('columnheader', { name: 'Full Name' })).toBeVisible();
      expect(screen.getByText('Test User Doula')).toBeVisible();
      expect(screen.queryByText('Other Doula')).toBeNull();
    });

    it('filters the profiles by the search term', async () => {
      const { user } = await setupUnlinked({
        unlinkedProfiles: [
          unlinkedProfile(),
          unlinkedProfile({
            slug: 'sunrise-doula',
            title: 'Sunrise Doula',
            email: 'sunrise@example.com',
          }),
        ],
      });

      await search(user, 'sunrise');

      expect(await screen.findByText('Sunrise Doula')).toBeVisible();
      expect(screen.queryByText('Test User Doula')).toBeNull();
      expect(screen.getByText('1 of 2 profiles')).toBeVisible();
    });

    it('hides the results when the search is cleared', async () => {
      const { user } = await setupUnlinked();

      await search(user, '');

      await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
      expect(screen.getByText('0 of 1 profiles')).toBeVisible();
      expect(screen.queryByText('No profiles match your search.')).toBeNull();
    });

    it('says so when the search has no matches', async () => {
      const { user } = await setupUnlinked();

      await search(user, 'zzz');

      expect(await screen.findByText('No profiles match your search.')).toBeVisible();
      expect(screen.getByText('0 of 1 profiles')).toBeVisible();
    });

    it('waits for the admin to stop typing before filtering', async () => {
      const { user } = await setupUnlinked({
        unlinkedProfiles: [
          unlinkedProfile(),
          unlinkedProfile({
            slug: 'sunrise-doula',
            title: 'Sunrise Doula',
            email: 'sunrise@example.com',
          }),
        ],
      });

      const searchInput = await screen.findByLabelText('Search profiles');
      await user.clear(searchInput);
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_DELAY);
      await user.type(searchInput, 'sun');

      expect(screen.queryByText('Sunrise Doula')).toBeNull();

      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_DELAY);
      expect(await screen.findByText('Sunrise Doula')).toBeVisible();
    });

    it('asks the admin to confirm the link', async () => {
      const { user } = await setupUnlinked();

      await user.click(await screen.findByRole('button', { name: 'Link' }));

      expect(
        screen.getByText(/Link profile "Test User Doula" \(matching-doula\) to this member/),
      ).toBeVisible();
      expect(screen.getByRole('button', { name: 'Link Profile' })).toBeVisible();
    });

    it('links and approves the profile', async () => {
      const { user, request } = await setupUnlinked({
        routes: { [`POST ${MEMBER_PATH}/profile/link`]: linkResponse() },
      });

      await user.click(await screen.findByRole('button', { name: 'Link' }));
      await user.click(screen.getByRole('button', { name: 'Link Profile' }));

      expect(await screen.findByRole('status')).toHaveTextContent(
        'Profile "matching-doula" linked and approved successfully',
      );
      expect(request).toHaveBeenCalledWith('POST', `${MEMBER_PATH}/profile/link`, {
        slug: 'matching-doula',
      });
    });

    it('shows the warning when Offline Responses were not carried over', async () => {
      const { user } = await setupUnlinked({
        routes: {
          [`POST ${MEMBER_PATH}/profile/link`]: linkResponse(
            "Profile linked, but the Legacy Membership's Offline Responses could not be carried over to this Member.",
          ),
        },
      });

      await user.click(await screen.findByRole('button', { name: 'Link' }));
      await user.click(screen.getByRole('button', { name: 'Link Profile' }));

      expect(await screen.findByText(/Offline Responses could not be carried over/)).toBeVisible();
    });

    it('shows an error when linking fails', async () => {
      silenceConsoleErrors();
      const { user } = await setupUnlinked({
        routes: { [`POST ${MEMBER_PATH}/profile/link`]: new Error('Failed') },
      });

      await user.click(await screen.findByRole('button', { name: 'Link' }));
      await user.click(screen.getByRole('button', { name: 'Link Profile' }));

      expect(await screen.findByText('Failed to link profile.')).toBeVisible();
    });

    it('does not link when the admin cancels', async () => {
      const { user, request } = await setupUnlinked();

      await user.click(await screen.findByRole('button', { name: 'Link' }));
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(request).not.toHaveBeenCalledWith(
        'POST',
        `${MEMBER_PATH}/profile/link`,
        expect.anything(),
      );
    });

    it('offers a retry when the unlinked profiles fail to load', async () => {
      silenceConsoleErrors();
      let calls = 0;
      const { user } = await setupUnlinked({
        routes: {
          'GET /api/admin/members/unlinked-profiles': () => {
            calls++;
            if (calls === 1) throw new Error('Failed');
            return { profiles: [unlinkedProfile()] };
          },
        },
      });

      expect(
        await screen.findByText('Failed to load unlinked profiles. Please try again.'),
      ).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByLabelText('Search profiles')).toBeVisible();
      expect(calls).toBe(2);
    });
  });

  describe('change slug', () => {
    it('is offered for a member with a slug', async () => {
      setup();

      expect(await screen.findByRole('button', { name: 'Rename Slug' })).toBeVisible();
    });

    it('needs a validly formatted new slug', async () => {
      const { user } = setup();

      await user.click(await screen.findByRole('button', { name: 'Rename Slug' }));
      const updateButton = screen.getByRole('button', { name: 'Update Slug' });
      expect(updateButton).toBeDisabled();

      await user.type(screen.getByLabelText('New slug'), 'Invalid Slug!');

      expect(screen.getByRole('alert')).toHaveTextContent(
        /lowercase letters, numbers, and hyphens/,
      );
      expect(updateButton).toBeDisabled();
    });

    it('changes the slug after the admin confirms', async () => {
      const { user, request } = setup({
        member: createMember({ slug: 'old-doula-slug' }),
        routes: {
          [`POST ${MEMBER_PATH}/profile/change-slug`]: changeSlugResponse(),
        },
      });

      await renameSlug(user, 'new-doula-slug');

      expect(
        await screen.findByText(
          'Slug changed from "old-doula-slug" to "new-doula-slug" successfully',
        ),
      ).toBeVisible();
      expect(request).toHaveBeenCalledWith('POST', `${MEMBER_PATH}/profile/change-slug`, {
        newSlug: 'new-doula-slug',
      });
      expect(screen.queryByLabelText('New slug')).toBeNull();
    });

    it('shows the server error when the new slug is taken', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        member: createMember({ slug: 'old-doula-slug' }),
        routes: {
          [`POST ${MEMBER_PATH}/profile/change-slug`]: {
            error: 'Slug "new-doula-slug" is already taken.',
          },
        },
      });

      await renameSlug(user, 'new-doula-slug');

      expect(await screen.findByText('Slug "new-doula-slug" is already taken.')).toBeVisible();
      expect(screen.getByLabelText('New slug')).toHaveValue('new-doula-slug');
    });

    it('shows the server explanation when the change is rejected', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        routes: {
          [`POST ${MEMBER_PATH}/profile/change-slug`]: new ApiError(409, {
            error: 'Slug "new-doula-slug" is already taken.',
          }),
        },
      });

      await renameSlug(user, 'new-doula-slug');

      expect(await screen.findByText('Slug "new-doula-slug" is already taken.')).toBeVisible();
    });

    it('shows a general error when the change fails without an explanation', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        routes: { [`POST ${MEMBER_PATH}/profile/change-slug`]: new ApiError(500, null) },
      });

      await renameSlug(user, 'new-doula-slug');

      expect(await screen.findByText('Failed to change slug.')).toBeVisible();
    });

    it('shows the image-move warning after a successful change', async () => {
      const { user } = setup({
        member: createMember({ slug: 'old-doula-slug' }),
        routes: {
          [`POST ${MEMBER_PATH}/profile/change-slug`]: changeSlugResponse(
            'Profile image could not be moved to the new slug and may need manual attention.',
          ),
        },
      });

      await renameSlug(user, 'new-doula-slug');

      expect(
        await screen.findByText(/Profile image could not be moved to the new slug/),
      ).toBeVisible();
    });
  });
});

type User = ReturnType<typeof userEvent.setup>;

async function confirmCleanSlateDelete(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Clean Slate Delete' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Clean Slate Delete' }),
  );
}

async function search(user: User, term: string) {
  const searchInput = await screen.findByLabelText('Search profiles');
  await user.clear(searchInput);
  await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_DELAY);
  if (term) await user.type(searchInput, term);
  await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_DELAY);
}

async function renameSlug(user: User, newSlug: string) {
  await user.click(await screen.findByRole('button', { name: 'Rename Slug' }));
  await user.type(screen.getByLabelText('New slug'), newSlug);
  await user.click(screen.getByRole('button', { name: 'Update Slug' }));
  await user.click(screen.getByRole('button', { name: 'Change Slug' }));
}

function silenceConsoleErrors() {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => spy.mockRestore());
}

function createMember(overrides: Partial<ApiMemberResponse> = {}): ApiMemberResponse {
  return {
    uid: UID,
    email: 'test@example.com',
    name: 'Test User',
    createdAt: '2024-01-15T10:30:00.000Z',
    isAdmin: false,
    membershipActive: false,
    subscriptionStart: '2024-01-01T00:00:00.000Z',
    membershipExpiresAt: '2025-01-01T00:00:00.000Z',
    slug: 'test-slug',
    profileCreatedAt: '2024-02-01T00:00:00.000Z',
    ...overrides,
  };
}

function createMemberWithoutSlug(overrides: Partial<ApiMemberResponse> = {}): ApiMemberResponse {
  return createMember({ slug: undefined, profileCreatedAt: undefined, ...overrides });
}

function unlinkedProfile(overrides: Partial<UnlinkedProfile> = {}): UnlinkedProfile {
  return {
    slug: 'matching-doula',
    title: 'Test User Doula',
    email: 'test@example.com',
    createdAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function profileResponse(draft: boolean) {
  return {
    success: true,
    slug: 'test-slug',
    profile: {
      title: 'Test Doula',
      bio: 'Mock profile content',
      credentials: 'CD(DONA)',
      pronouns: 'she/her',
      tags: ['birth-doula'],
      draft,
      createdAt: '2024-02-01T00:00:00.000Z',
      updatedAt: '2024-02-01T00:00:00.000Z',
    },
  };
}

function linkResponse(warning?: string) {
  return {
    success: true,
    member: createMember({ slug: 'matching-doula' }),
    offlineResponsesCarried: warning === undefined,
    ...(warning !== undefined && { warning }),
  };
}

function changeSlugResponse(imageMoveWarning?: string) {
  return {
    success: true,
    member: createMember({ slug: 'new-doula-slug' }),
    oldSlug: 'old-doula-slug',
    newSlug: 'new-doula-slug',
    ...(imageMoveWarning !== undefined && { imageMoveWarning }),
  };
}

/** A member without a slug, with fake timers for the search debounce, after the first debounce. */
async function setupUnlinked({
  member = createMemberWithoutSlug(),
  unlinkedProfiles = [unlinkedProfile()],
  routes = {},
}: {
  member?: ApiMemberResponse;
  unlinkedProfiles?: UnlinkedProfile[];
  routes?: Record<string, unknown>;
} = {}) {
  const result = setup({
    member,
    useFakeTimers: true,
    routes: {
      'GET /api/admin/members/unlinked-profiles': { profiles: unlinkedProfiles },
      ...routes,
    },
  });
  await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_DELAY);
  return result;
}

function setup({
  member = createMember(),
  profileDraft = true,
  keepLoading = false,
  useFakeTimers = false,
  routes = {},
}: {
  member?: ApiMemberResponse;
  profileDraft?: boolean;
  keepLoading?: boolean;
  useFakeTimers?: boolean;
  routes?: Record<string, unknown>;
} = {}) {
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };

  if (useFakeTimers) {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    onTestFinished(() => {
      vi.useRealTimers();
    });
  }

  const pendingMember = Promise.withResolvers<ApiMemberResponse>();
  const request = fakeRequest({
    [`GET ${MEMBER_PATH}`]: keepLoading ? () => pendingMember.promise : member,
    [`GET ${MEMBER_PATH}/profile`]: profileResponse(profileDraft),
    ...routes,
  });
  const onDeleted = vi.fn();

  render(MemberDetail, { api: membersApi(request), uid: UID, onDeleted });

  const user = useFakeTimers
    ? userEvent.setup({ advanceTimers: (delay) => vi.advanceTimersByTimeAsync(delay) })
    : userEvent.setup();

  return { user, request, onDeleted, resolveMember: pendingMember.resolve };
}
