import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { membersApi } from '../api/members-api';
import type { ApiMemberResponse } from '../api-types/api-member-response';
import { fakeRequest } from '../testing/fake-request';
import MemberProfilePreview from './MemberProfilePreview.svelte';

describe('MemberProfilePreview', () => {
  it('shows the profile with the ImageKit photo', async () => {
    setup();

    const image = await screen.findByRole('img', { name: 'Headshot of Jane Doe' });
    // The cache-busting query keeps a new upload from being masked by the cached image.
    expect(image.getAttribute('src')).toMatch(
      /^https:\/\/ik\.imagekit\.io\/doulacoop\/tr:w-300,h-300,fo-face,z-0\.5,di-default-profile\.png\/doulas\/jane-doe\/jane-doe-profile\?v=\d+$/,
    );
    expect(screen.getByText('A passionate doula serving the community.')).toBeVisible();
  });

  it('links back to the member and on to the editor', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Profile Preview' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to Member' })).toHaveAttribute(
      'href',
      '/members/test-uid',
    );
    expect(screen.getByRole('link', { name: 'Edit Profile' })).toHaveAttribute(
      'href',
      '/members/test-uid/profile/edit',
    );
  });

  it('warns when the member has no linked profile', async () => {
    setup({ member: { ...MEMBER, slug: undefined, profileCreatedAt: undefined } });

    expect(await screen.findByText('This member does not have a linked profile.')).toBeVisible();
  });

  it('shows an error when the profile fails to load', async () => {
    setup({ profile: new Error('boom') });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load profile content. Please try again.',
    );
  });
});

const MEMBER: ApiMemberResponse = {
  uid: 'test-uid',
  email: 'jane@example.com',
  name: 'Jane Doe',
  createdAt: '2024-01-01T00:00:00.000Z',
  isAdmin: false,
  membershipActive: true,
  slug: 'jane-doe',
  profileCreatedAt: '2024-01-01T00:00:00.000Z',
};

function setup({
  member = MEMBER,
  profile = {
    success: true,
    slug: 'jane-doe',
    profile: { title: 'Jane Doe', bio: 'A passionate doula serving the community.' },
  },
}: { member?: ApiMemberResponse; profile?: unknown } = {}) {
  const request = fakeRequest({
    'GET /api/admin/members/test-uid': member,
    'GET /api/admin/members/test-uid/profile': profile,
  });
  render(MemberProfilePreview, { api: membersApi(request), uid: 'test-uid' });
  return { request };
}
