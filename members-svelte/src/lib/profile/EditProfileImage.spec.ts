import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { fakeMember, fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import type { ProfileData } from '../types/profile-data';
import EditProfileImage from './EditProfileImage.svelte';

const PROFILE_PATH = '/api/profiles/jane-doe';
const IMAGE_PATH = `${PROFILE_PATH}/image`;
const DISPLAY_URL =
  'https://ik.imagekit.io/doulacoop/tr:w-300,h-300,fo-face,z-0.5,di-default-profile.png/doulas/jane-doe/jane-doe-profile';

const profile: ProfileData = {
  title: 'Jane Doe',
  bio: 'Experienced doula',
  image: 'https://ik.imagekit.io/doulacoop/doulas/jane-doe/jane-doe-profile',
};

describe('EditProfileImage', () => {
  describe('when the profile has a custom image', () => {
    it('shows the current image', async () => {
      setup({ hasCustomImage: true });

      const image = await screen.findByRole('img', { name: /profile image of jane doe/i });
      expect(image.getAttribute('src')).toMatch(new RegExp(`^${escape(DISPLAY_URL)}\\?v=\\d+$`));
    });

    it('offers Change Photo', async () => {
      setup({ hasCustomImage: true });

      expect(await screen.findByText(/change photo/i)).toBeVisible();
    });

    it('offers Remove Photo', async () => {
      setup({ hasCustomImage: true });

      expect(await screen.findByRole('button', { name: /remove photo/i })).toBeVisible();
    });

    it('has no Edit Photo button', async () => {
      setup({ hasCustomImage: true });

      await screen.findByText(/change photo/i);
      expect(screen.queryByRole('button', { name: /edit photo/i })).toBeNull();
    });
  });

  describe('when the profile has no custom image', () => {
    it('shows the default placeholder image', async () => {
      setup();

      const image = await screen.findByRole('img', { name: /default profile placeholder/i });
      expect(image).toBeVisible();
      expect(image.getAttribute('src')).toContain('di-default-profile.png');
    });

    it('explains the default placeholder', async () => {
      setup();

      expect(await screen.findByText(/no custom profile image set/i)).toBeVisible();
      expect(
        screen.getByText(/default placeholder is shown on your public profile/i),
      ).toBeVisible();
    });

    it('offers Add Photo', async () => {
      setup();

      expect(await screen.findByText(/add photo/i)).toBeVisible();
    });

    it('has no Remove Photo button', async () => {
      setup();

      await screen.findByText(/add photo/i);
      expect(screen.queryByRole('button', { name: /remove photo/i })).toBeNull();
    });
  });

  describe('file selection', () => {
    it('rejects a file that is not an image', async () => {
      const { user } = setup();

      const input = await screen.findByLabelText(/add photo/i);
      input.removeAttribute('accept'); // Allow selecting any file to test validation
      await user.upload(input, new File(['test'], 'test.txt', { type: 'text/plain' }));

      expect(screen.getByText(/please select a valid image/i)).toBeVisible();
    });

    it('rejects a file that is too large', async () => {
      const { user } = setup();

      const file = new File([''], 'large.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 20 * 1024 * 1024 });
      await user.upload(await screen.findByLabelText(/add photo/i), file);

      expect(screen.getByText(/image is too large/i)).toBeVisible();
    });

    it('previews a valid file', async () => {
      const { user, createObjectURL } = setup();

      const file = photo();
      await user.upload(await screen.findByLabelText(/add photo/i), file);

      const preview = screen.getByRole('img', { name: /preview/i });
      expect(preview).toBeVisible();
      expect(preview).toHaveAttribute('src', 'blob:preview');
      expect(createObjectURL).toHaveBeenCalledWith(file);
    });

    it('offers upload actions once a file is chosen', async () => {
      const { user } = setup();

      await user.upload(await screen.findByLabelText(/add photo/i), photo());

      expect(screen.getByRole('button', { name: /upload photo/i })).toBeVisible();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeVisible();
    });

    it('uploads the file when Upload Photo is clicked', async () => {
      const { user, request } = setup();

      await user.upload(await screen.findByLabelText(/add photo/i), photo());
      await user.click(screen.getByRole('button', { name: /upload photo/i }));

      expect(
        await screen.findByText(
          'Profile image updated! Your public profile will reflect this change shortly.',
        ),
      ).toBeVisible();
      expect(request).toHaveBeenCalledWith('POST', IMAGE_PATH, {
        imageData: expect.stringMatching(/^data:image\/jpeg;base64,/) as unknown,
        mimeType: 'image/jpeg',
      });
    });

    it('shows the error and keeps the selection when the upload fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({ upload: new ApiError(413, null) });

      await user.upload(await screen.findByLabelText(/add photo/i), photo());
      await user.click(screen.getByRole('button', { name: /upload photo/i }));

      expect(await screen.findByText('Image too large. Maximum size is 10MB.')).toBeVisible();
      // Should remain in selecting state
      expect(screen.getByRole('button', { name: /upload photo/i })).toBeVisible();
    });

    it('clears the selection when Cancel is clicked', async () => {
      const { user, revokeObjectURL } = setup();

      await user.upload(await screen.findByLabelText(/add photo/i), photo());
      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(screen.queryByRole('img', { name: /preview/i })).toBeNull();
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    });
  });

  describe('delete workflow', () => {
    it('deletes the image when the removal is confirmed', async () => {
      const { user, request } = setup({ hasCustomImage: true });

      await user.click(await screen.findByRole('button', { name: /remove photo/i }));
      await user.click(screen.getByRole('button', { name: /^remove photo$/i }));

      expect(await screen.findByText(/profile image removed/i)).toBeVisible();
      expect(request.mock.calls.filter(([method]) => method === 'DELETE')).toEqual([
        ['DELETE', IMAGE_PATH],
      ]);
    });

    it('shows a success message after the removal', async () => {
      const { user } = setup({ hasCustomImage: true });

      await user.click(await screen.findByRole('button', { name: /remove photo/i }));
      await user.click(screen.getByRole('button', { name: /^remove photo$/i }));

      expect(await screen.findByText(/profile image removed/i)).toBeVisible();
    });

    it('shows the error when the removal fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({ hasCustomImage: true, remove: new ApiError(0, null) });

      await user.click(await screen.findByRole('button', { name: /remove photo/i }));
      await user.click(screen.getByRole('button', { name: /^remove photo$/i }));

      expect(
        await screen.findByText('Failed to delete profile image. Please try again.'),
      ).toBeVisible();
    });
  });
});

function photo() {
  return new File(['jpeg'], 'photo.jpg', { type: 'image/jpeg' });
}

function escape(text: string) {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

function setup({
  hasCustomImage = false,
  upload = { success: true },
  remove = { success: true },
}: { hasCustomImage?: boolean; upload?: unknown; remove?: unknown } = {}) {
  const createObjectURL = vi.fn(() => 'blob:preview');
  const revokeObjectURL = vi.fn();
  const original = {
    createObjectURL: Reflect.get(URL, 'createObjectURL') as unknown,
    revokeObjectURL: Reflect.get(URL, 'revokeObjectURL') as unknown,
  };
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  onTestFinished(() => {
    Object.assign(URL, original);
  });

  const member = fakeMemberStore({
    value: fakeMember({ slug: 'jane-doe', profileCreatedAt: new Date(0) }),
  });
  const request = fakeRequest({
    [`GET ${PROFILE_PATH}`]: profile,
    [`POST ${IMAGE_PATH}`]: upload,
    [`DELETE ${IMAGE_PATH}`]: remove,
  });
  const fetchFn = vi.fn(async () => ({ ok: hasCustomImage }) as Response);
  render(EditProfileImage, { member, request, fetchFn });
  const user = userEvent.setup();
  return { user, request, createObjectURL, revokeObjectURL };
}

function silenceConsoleErrors() {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => spy.mockRestore());
}
