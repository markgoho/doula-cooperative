import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { fakeMember, fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import type { Member } from '../types/member';
import ProfilePreviewPage from './ProfilePreviewPage.svelte';

const PROFILE_PATH = '/api/profiles/jane-doe';

describe('ProfilePreviewPage', () => {
  it('links back to Edit Profile', () => {
    setup();

    expect(screen.getByRole('link', { name: 'Back to Edit Profile' })).toHaveAttribute(
      'href',
      '/profile',
    );
  });

  it('shows a loading message while the member document loads', () => {
    setup({ memberLoading: true });

    expect(screen.getByText('Loading your profile...')).toBeVisible();
  });

  it('shows a loading message while the profile loads', () => {
    setup({ getProfile: () => new Promise(() => {}) });

    expect(screen.getByText('Loading your profile...')).toBeVisible();
  });

  it('asks a member without a slug to set up a profile', () => {
    setup({ memberValue: fakeMember() });

    expect(screen.getByRole('heading', { name: 'Profile Setup Required' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Membership page' })).toHaveAttribute(
      'href',
      '/membership',
    );
  });

  it('previews the profile with its ImageKit image', async () => {
    setup();

    expect(await screen.findByRole('heading', { name: 'Jane Doe', level: 1 })).toBeVisible();
    expect(screen.getByText('I am a doula.')).toBeVisible();
    expect(screen.getByRole('img', { name: 'Headshot of Jane Doe' }).getAttribute('src')).toContain(
      '/doulas/jane-doe/jane-doe-profile?v=',
    );
  });

  it('shows an error with Retry when the profile fails to load, and retries', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => spy.mockRestore());
    let attempts = 0;
    const { user } = setup({
      getProfile: () => {
        attempts++;
        if (attempts === 1) throw new ApiError(500, null);
        return { title: 'Jane Doe', bio: 'I am a doula.' };
      },
    });

    expect(await screen.findByRole('heading', { name: 'Profile Load Error' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('heading', { name: 'Jane Doe', level: 1 })).toBeVisible();
  });
});

function setup({
  memberValue = fakeMember({ slug: 'jane-doe', profileCreatedAt: new Date(0) }),
  memberLoading = false,
  getProfile = { title: 'Jane Doe', bio: 'I am a doula.' },
}: { memberValue?: Member; memberLoading?: boolean; getProfile?: unknown } = {}) {
  const member = { ...fakeMemberStore(), value: memberLoading ? undefined : memberValue };
  const request = fakeRequest({ [`GET ${PROFILE_PATH}`]: getProfile });
  const fetchFn = vi.fn(async () => ({ ok: true }) as Response);
  render(ProfilePreviewPage, { member, request, fetchFn });
  const user = userEvent.setup();
  return { user };
}
