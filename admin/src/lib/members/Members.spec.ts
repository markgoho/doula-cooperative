import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { membersApi } from '../api/members-api';
import type { ApiListMembersResponse } from '../api-types/api-list-members-response';
import { fakeRequest } from '../testing/fake-request';
import Members from './Members.svelte';

describe('Members', () => {
  it('shows the member count and the members', async () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Members', level: 1 })).toBeVisible();
    expect(await screen.findByText('alice@example.com')).toBeVisible();
    expect(screen.getByText('Total Members: 1')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the warning when the API skipped invalid records', async () => {
    setup({
      response: {
        members: [],
        total: 0,
        warning: 'Warning: 2 member(s) have invalid data and were excluded.',
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('2 member(s) have invalid data');
  });

  it('shows an error when the members fail to load', async () => {
    setup({ response: new Error('boom') });

    expect(await screen.findByText('Failed to load members. Please try again.')).toBeVisible();
    expect(screen.getByText('Total Members: 0')).toBeVisible();
  });
});

function setup({
  response = {
    members: [
      {
        uid: 'm-1',
        email: 'alice@example.com',
        name: 'Alice',
        createdAt: '2024-01-15T00:00:00.000Z',
        isAdmin: false,
        membershipActive: true,
      },
    ],
    total: 1,
  },
}: { response?: ApiListMembersResponse | Error } = {}) {
  const request = fakeRequest({ 'GET /api/admin/members': response });
  render(Members, { api: membersApi(request) });
  return { request };
}
