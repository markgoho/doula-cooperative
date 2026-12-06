import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { fakeMember, fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import type { Member } from '../types/member';
import type { ProfileData } from '../types/profile-data';
import EditProfile from './EditProfile.svelte';

const PROFILE_PATH = '/api/profiles/jane-doe';

const defaultProfile: ProfileData = {
  title: 'Jane Doe',
  credentials: 'CD(DONA), CPD',
  bio: 'Experienced doula serving families with compassion.',
  image: 'https://example.com/jane.jpg',
  tags: ['Birth Doula', 'Postpartum Doula'],
  contact: {
    business_name: 'Gentle Birth Support',
    website: 'example.com',
    phone: '555-123-4567',
    email: 'jane@example.com',
  },
};

describe('EditProfile', () => {
  describe('loading states', () => {
    it('shows a loading message while the member document loads', () => {
      setup({ memberLoading: true });

      expect(screen.getByText('Loading your profile...')).toBeVisible();
    });

    it('shows a loading message while the profile loads', () => {
      setup({ getProfile: () => new Promise(() => {}) });

      expect(screen.getByText('Loading your profile...')).toBeVisible();
    });
  });

  describe('no profile state', () => {
    it('shows the profile setup message when the member has no slug', () => {
      setup({ memberValue: fakeMember() });

      expect(screen.getByText('Profile Setup Required')).toBeVisible();
    });

    it('links to the membership page when the member has no slug', () => {
      setup({ memberValue: fakeMember() });

      expect(screen.getByRole('link', { name: 'Membership page' })).toHaveAttribute(
        'href',
        '/membership',
      );
    });

    it('shows the setup message rather than a load error when there is no slug', async () => {
      const { request } = setup({ memberValue: fakeMember() });

      await Promise.resolve();
      expect(screen.getByText('Profile Setup Required')).toBeVisible();
      expect(screen.queryByText('Profile Load Error')).toBeNull();
      expect(request).not.toHaveBeenCalled();
    });
  });

  describe('error state', () => {
    it('shows an error with a retry button when the profile fails to load', async () => {
      silenceConsoleErrors();
      setup({ getProfile: new ApiError(404, { error: 'Not found' }) });

      expect(await screen.findByText('Profile Load Error')).toBeVisible();
      expect(screen.getByRole('button', { name: /Retry/i })).toBeVisible();
    });

    it('loads the profile again when Retry is clicked', async () => {
      silenceConsoleErrors();
      let attempts = 0;
      const { user } = setup({
        getProfile: () => {
          attempts++;
          if (attempts === 1) throw new ApiError(500, null);
          return defaultProfile;
        },
      });

      await user.click(await screen.findByRole('button', { name: /Retry/i }));

      expect(await screen.findByLabelText('Name *')).toHaveValue('Jane Doe');
      expect(attempts).toBe(2);
    });
  });

  describe('form initialization', () => {
    it('fills the form with the profile', async () => {
      setup();

      expect(await screen.findByLabelText('Name *')).toHaveValue('Jane Doe');
      expect(screen.getByLabelText('Credentials')).toHaveValue('CD(DONA), CPD');
      expect(screen.getByLabelText('Bio *')).toHaveValue(
        'Experienced doula serving families with compassion.',
      );
    });

    it('fills the contact information fields', async () => {
      setup();

      expect(await screen.findByLabelText('Business Name')).toHaveValue('Gentle Birth Support');
      expect(screen.getByLabelText('Phone')).toHaveValue('555-123-4567');
      expect(screen.getByLabelText('Email')).toHaveValue('jane@example.com');
      expect(screen.getByLabelText('Website')).toHaveValue('example.com');
    });

    it('checks the selected tags', async () => {
      setup();

      expect(await screen.findByRole('checkbox', { name: 'Birth Doula' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Postpartum Doula' })).toBeChecked();
    });
  });

  describe('form validation', () => {
    it('requires a name', async () => {
      const { user } = setup();

      await user.clear(await screen.findByLabelText('Name *'));
      await user.tab();

      expect(await screen.findByText('Name is required')).toBeVisible();
    });

    it('requires a bio', async () => {
      const { user } = setup();

      await user.clear(await screen.findByLabelText('Bio *'));
      await user.tab();

      expect(await screen.findByText('Bio is required')).toBeVisible();
    });

    it('flags an invalid email', async () => {
      const { user } = setup();

      const emailInput = await screen.findByLabelText('Email');
      await user.clear(emailInput);
      await user.type(emailInput, 'invalid-email');
      await user.tab();

      expect(await screen.findByText('Please enter a valid email address')).toBeVisible();
    });

    it('disables Save Profile when the form is invalid', async () => {
      const { user } = setup();

      await user.clear(await screen.findByLabelText('Name *'));

      expect(screen.getByRole('button', { name: 'Save Profile' })).toBeDisabled();
    });

    it('enables Save Profile when the form is valid', async () => {
      setup();

      expect(await screen.findByRole('button', { name: 'Save Profile' })).toBeEnabled();
    });
  });

  describe('form submission', () => {
    it('shows the error message when the update fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        updateProfile: new ApiError(403, { error: 'Requires active membership' }),
      });

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));

      expect(
        await screen.findByText('Active membership required to update profile.'),
      ).toBeVisible();
    });

    it('shows a general error message for unknown errors', async () => {
      silenceConsoleErrors();
      const { user } = setup({ updateProfile: new ApiError(500, null) });

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText(/failed to update profile/i)).toBeVisible();
    });

    it('shows a success message after the update', async () => {
      const { user } = setup();

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText(/profile updated successfully/i)).toBeVisible();
    });

    it('shows Saving... while the update runs', async () => {
      const { user } = setup({ updateProfile: () => new Promise(() => {}) });

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText(/Saving/i)).toBeVisible();
    });

    it('disables the submit button while the update runs', async () => {
      const { user } = setup({ updateProfile: () => new Promise(() => {}) });

      const submitButton = await screen.findByRole('button', { name: 'Save Profile' });
      await user.click(submitButton);

      await waitFor(() => expect(submitButton).toBeDisabled());
    });

    it('sends the edited profile', async () => {
      const { user, request } = setup();

      const titleInput = await screen.findByLabelText('Name *');
      await user.clear(titleInput);
      await user.type(titleInput, 'New Name');
      await user.click(screen.getByRole('button', { name: 'Save Profile' }));

      await waitFor(() =>
        expect(request).toHaveBeenCalledWith(
          'PUT',
          PROFILE_PATH,
          expect.objectContaining({ title: 'New Name' }),
        ),
      );
    });

    it('shows the profile the server saved', async () => {
      const { user } = setup({
        updateProfile: (body: ProfileData) => ({
          success: true,
          profile: { ...body, title: 'Jane Doe (saved)' },
        }),
      });

      await user.type(await screen.findByLabelText('Pronouns (optional)'), 'she/her');
      await user.click(screen.getByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText(/profile updated successfully/i)).toBeVisible();
      await waitFor(() => expect(screen.getByLabelText('Name *')).toHaveValue('Jane Doe (saved)'));
    });
  });

  describe('cancel', () => {
    it('resets the form to the saved values when there are changes', async () => {
      const { user } = setup();

      const titleInput = await screen.findByLabelText('Name *');
      await user.clear(titleInput);
      await user.type(titleInput, 'Modified Name');
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(titleInput).toHaveValue('Jane Doe');
    });

    it('clears error messages when there are changes', async () => {
      silenceConsoleErrors();
      const { user } = setup({ updateProfile: new ApiError(500, null) });

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));
      expect(await screen.findByText(/failed to update profile/i)).toBeVisible();

      // Make a change so the form is dirty, then cancel
      await user.type(screen.getByLabelText('Name *'), 'x');
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByText(/failed to update profile/i)).toBeNull();
    });

    it('says there is nothing to discard when there are no changes', async () => {
      const { user } = setup();

      await user.click(await screen.findByRole('button', { name: 'Cancel' }));

      expect(screen.getByText('No changes to discard.')).toBeVisible();
    });
  });

  describe('profile image', () => {
    it('shows the ImageKit profile image', async () => {
      setup();

      const image = await screen.findByRole('img', { name: /profile image of jane doe/i });
      expect(image.getAttribute('src')).toContain('ik.imagekit.io');
      expect(image.getAttribute('src')).toContain('di-default-profile.png');
    });

    it('links to the image editor beside the image', async () => {
      setup();

      const editImageLink = await screen.findByRole('link', { name: 'Edit Profile Image' });
      expect(editImageLink).toHaveAttribute('href', '/profile/image');

      // The link belongs to the Profile Image form group, not the page nav
      const image = screen.getByRole('img', { name: /profile image of jane doe/i });
      expect(editImageLink.closest('.form-group')).toContainElement(image);
    });

    it('explains the default image when no custom image is set', async () => {
      setup({ hasCustomImage: false });

      expect(await screen.findByText(/no custom profile image set/i)).toBeVisible();
    });

    it('does not explain the default image when a custom image exists', async () => {
      setup({ hasCustomImage: true });

      await screen.findByRole('img', { name: /profile image of jane doe/i });
      expect(screen.queryByText(/no custom profile image set/i)).toBeNull();
    });

    it('labels the default placeholder when there is no custom image', async () => {
      setup({ hasCustomImage: false });

      expect(
        await screen.findByRole('img', { name: /default profile placeholder/i }),
      ).toBeVisible();
    });

    it('checks ImageKit with a raw HEAD request, never the authenticated request', async () => {
      const { fetchFn } = setup();

      await screen.findByRole('img', { name: /profile image of jane doe/i });
      expect(fetchFn).toHaveBeenCalledWith(
        expect.stringMatching(
          /^https:\/\/ik\.imagekit\.io\/doulacoop\/doulas\/jane-doe\/jane-doe-profile\?v=\d+$/,
        ),
        { method: 'HEAD' },
      );
    });
  });

  describe('membership', () => {
    it('shows the draft notice for a draft profile', async () => {
      setup({ getProfile: { ...defaultProfile, draft: true } });

      expect(await screen.findByText('Profile in Draft Mode')).toBeVisible();
    });

    it('does not load the profile for an inactive member', async () => {
      silenceConsoleErrors();
      const { request } = setup({ memberValue: activeMember({ membershipActive: false }) });

      expect(await screen.findByText('Profile Load Error')).toBeVisible();
      expect(request).not.toHaveBeenCalled();
    });
  });
});

function activeMember(overrides: Partial<Member> = {}): Member {
  return fakeMember({ slug: 'jane-doe', profileCreatedAt: new Date(0), ...overrides });
}

function setup({
  memberValue = activeMember(),
  memberLoading = false,
  getProfile = defaultProfile,
  updateProfile = (body: ProfileData) => ({ success: true, profile: body }),
  hasCustomImage = true,
}: {
  memberValue?: Member;
  /** The member document hasn't loaded yet. */
  memberLoading?: boolean;
  getProfile?: unknown;
  updateProfile?: unknown;
  hasCustomImage?: boolean;
} = {}) {
  const member = { ...fakeMemberStore(), value: memberLoading ? undefined : memberValue };
  const request = fakeRequest({
    [`GET ${PROFILE_PATH}`]: getProfile,
    [`PUT ${PROFILE_PATH}`]: updateProfile,
  });
  const fetchFn = vi.fn(async () => ({ ok: hasCustomImage }) as Response);
  render(EditProfile, { member, request, fetchFn });
  const user = userEvent.setup();
  return { user, request, fetchFn };
}

function silenceConsoleErrors() {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => spy.mockRestore());
}
