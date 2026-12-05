import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { membersApi } from '../api/members-api';
import type { ApiMemberResponse } from '../api-types/api-member-response';
import { fakeRequest } from '../testing/fake-request';
import MemberProfileEdit from './MemberProfileEdit.svelte';

const PROFILE_PATH = '/api/admin/members/test-uid/profile';
const IMAGE_PATH = '/api/profiles/jane-doe/image';

describe('MemberProfileEdit', () => {
  describe('profile form', () => {
    it('fills the form from the saved profile', async () => {
      setup();

      expect(await screen.findByLabelText('Name *')).toHaveValue('Jane Doe');
      expect(screen.getByLabelText('Bio *')).toHaveValue(
        'A passionate doula serving the community.',
      );
      expect(screen.getByRole('checkbox', { name: 'Birth Doula' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Postpartum Doula' })).not.toBeChecked();
    });

    it('saves the edited profile', async () => {
      const { user, request } = setup({
        routes: {
          [`PUT ${PROFILE_PATH}`]: (body: object) =>
            profileResponse({ ...body, title: 'Jane Doe (saved)' }),
        },
      });

      await user.type(await screen.findByLabelText('Pronouns (optional)'), 'she/her');
      await user.click(screen.getByRole('checkbox', { name: 'Postpartum Doula' }));
      await user.click(screen.getByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText('Profile updated successfully.')).toBeVisible();
      expect(request).toHaveBeenCalledWith('PUT', PROFILE_PATH, {
        title: 'Jane Doe',
        bio: 'A passionate doula serving the community.',
        pronouns: 'she/her',
        tags: ['Birth Doula', 'Postpartum Doula'],
      });
      // The form shows what the server saved.
      expect(screen.getByLabelText('Name *')).toHaveValue('Jane Doe (saved)');
    });

    it('shows the server error when saving fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({
        routes: { [`PUT ${PROFILE_PATH}`]: new ApiError(400, { error: 'Bio is too long' }) },
      });

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText('Bio is too long')).toBeVisible();
      expect(screen.queryByText('Profile updated successfully.')).toBeNull();
    });

    it('shows a general error when saving fails without an explanation', async () => {
      silenceConsoleErrors();
      const { user } = setup({ routes: { [`PUT ${PROFILE_PATH}`]: new ApiError(500, null) } });

      await user.click(await screen.findByRole('button', { name: 'Save Profile' }));

      expect(await screen.findByText('Failed to update profile. Please try again.')).toBeVisible();
    });

    it('requires a name before saving', async () => {
      const { user } = setup();

      await user.clear(await screen.findByLabelText('Name *'));
      await user.tab();

      expect(screen.getByText('Name is required')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Save Profile' })).toBeDisabled();
    });

    it('flags an invalid contact email', async () => {
      const { user } = setup();

      await user.type(await screen.findByLabelText('Email'), 'not-an-email');
      await user.tab();

      expect(screen.getByText('Please enter a valid email address')).toBeVisible();
    });

    it('leaves the editor on cancel', async () => {
      const { user, onCancel } = setup();

      await user.click(await screen.findByRole('button', { name: 'Cancel' }));

      expect(onCancel).toHaveBeenCalledOnce();
    });

    it('warns when the member has no linked profile', async () => {
      setup({ linked: false });

      expect(await screen.findByText('This member does not have a linked profile.')).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Save Profile' })).toBeNull();
    });
  });

  describe('profile image', () => {
    it('uploads the selected photo for the member being edited', async () => {
      const { user, request } = setup();

      const file = new File(['photo'], 'photo.png', { type: 'image/png' });
      await user.upload(await screen.findByLabelText(/change photo/i), file);

      // The file is read asynchronously, so wait for the outcome before asserting
      expect(await screen.findByText('Profile image updated.')).toBeVisible();
      const imageData: unknown = expect.stringMatching(/^data:image\/png;base64,/);
      expect(request).toHaveBeenCalledWith('POST', IMAGE_PATH, {
        imageData,
        mimeType: 'image/png',
      });
    });

    it('rejects a file that is not a supported image', async () => {
      const { user, request } = setup();

      const input = await screen.findByLabelText(/change photo/i);
      input.removeAttribute('accept'); // Allow selecting any file to test validation
      await user.upload(input, new File(['notes'], 'notes.txt', { type: 'text/plain' }));

      expect(screen.getByText(/please select a valid image/i)).toBeVisible();
      expect(request).not.toHaveBeenCalledWith('POST', IMAGE_PATH, expect.anything());
    });

    it('reports a failed upload', async () => {
      silenceConsoleErrors();
      const { user } = setup({ routes: { [`POST ${IMAGE_PATH}`]: new Error('upload failed') } });

      const file = new File(['photo'], 'photo.png', { type: 'image/png' });
      await user.upload(await screen.findByLabelText(/change photo/i), file);

      expect(await screen.findByText(/failed to upload profile image/i)).toBeVisible();
    });

    it('removes the photo only after the admin confirms', async () => {
      const { user, request } = setup();

      await user.click(await screen.findByRole('button', { name: /remove photo/i }));
      expect(request).not.toHaveBeenCalledWith('DELETE', IMAGE_PATH);

      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /remove photo/i }));

      expect(request).toHaveBeenCalledWith('DELETE', IMAGE_PATH);
      expect(await screen.findByText('Profile image removed.')).toBeVisible();
    });
  });
});

function silenceConsoleErrors() {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => spy.mockRestore());
}

function profileResponse(profile: unknown) {
  return {
    success: true,
    slug: 'jane-doe',
    profile: {
      ...(profile as object),
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
  };
}

function setup({
  linked = true,
  routes = {},
}: { linked?: boolean; routes?: Record<string, unknown> } = {}) {
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };

  const member: ApiMemberResponse = {
    uid: 'test-uid',
    email: 'jane@example.com',
    name: 'Jane Doe',
    createdAt: '2024-01-01T00:00:00.000Z',
    isAdmin: false,
    membershipActive: true,
    ...(linked && { slug: 'jane-doe', profileCreatedAt: '2024-01-01T00:00:00.000Z' }),
  };
  const request = fakeRequest({
    'GET /api/admin/members/test-uid': member,
    [`GET ${PROFILE_PATH}`]: profileResponse({
      title: 'Jane Doe',
      bio: 'A passionate doula serving the community.',
      tags: ['Birth Doula'],
    }),
    [`POST ${IMAGE_PATH}`]: { success: true, url: 'https://example.com/photo.png' },
    [`DELETE ${IMAGE_PATH}`]: { success: true },
    ...routes,
  });
  const onCancel = vi.fn();

  render(MemberProfileEdit, { api: membersApi(request), uid: 'test-uid', onCancel });
  const user = userEvent.setup();
  return { user, request, onCancel };
}
