import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ApiUnclaimedProfileResponse } from '../api-types/admin-unclaimed-profiles-api.types';
import { unclaimedApi } from '../api/unclaimed-api';
import { fakeRequest } from '../testing/fake-request';
import UnclaimedProfiles from './UnclaimedProfiles.svelte';

const LIST = 'GET /api/admin/unclaimed-profiles?limit=100&offset=0';
const REFRESH = 'POST /api/admin/unclaimed-profiles/refresh-payment-dates';

describe('UnclaimedProfiles', () => {
  it('shows the heading, the total and the profiles', async () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Legacy Membership', level: 1 })).toBeVisible();
    expect(await screen.findByText('Alice Unclaimed')).toBeVisible();
    expect(screen.getByText('Total Unclaimed: 1')).toBeVisible();
  });

  it('shows the load error when the list fails', async () => {
    setup({ list: new Error('boom') });

    expect(
      await screen.findByText('Failed to load unclaimed profiles. Please try again.'),
    ).toBeVisible();
  });

  it('refreshes payment dates, reports the counts and reloads the list', async () => {
    const { user, request } = setup({ refresh: { success: true, updatedCount: 2, totalCount: 5 } });
    await screen.findByText('Alice Unclaimed');

    await user.click(screen.getByRole('button', { name: 'Refresh Payment Dates' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Updated 2 of 5 profiles');
    expect(
      request.mock.calls.filter(([method, path]) => `${method} ${path}` === LIST),
    ).toHaveLength(2);
  });

  it('reports a failed refresh', async () => {
    const { user } = setup({ refresh: new Error('boom') });
    await screen.findByText('Alice Unclaimed');

    await user.click(screen.getByRole('button', { name: 'Refresh Payment Dates' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Failed to refresh payment dates');
  });

  it('disables the refresh button while refreshing', async () => {
    const { user } = setup({ refresh: () => new Promise(() => {}) });
    await screen.findByText('Alice Unclaimed');

    await user.click(screen.getByRole('button', { name: 'Refresh Payment Dates' }));

    expect(screen.getByRole('button', { name: 'Refreshing...' })).toBeDisabled();
  });
});

function setup({
  list = {
    profiles: [
      {
        email: 'alice@example.com',
        name: 'Alice Unclaimed',
        subscriptionStart: '2024-01-15T12:00:00.000Z',
        lastPayment: '2024-01-15T12:00:00.000Z',
        nextPayment: '2025-01-15T12:00:00.000Z',
      } satisfies ApiUnclaimedProfileResponse,
    ],
    total: 1,
  },
  refresh = { success: true, updatedCount: 0, totalCount: 0 },
}: { list?: unknown; refresh?: unknown } = {}) {
  const request = fakeRequest({ [LIST]: list, [REFRESH]: refresh });
  render(UnclaimedProfiles, { api: unclaimedApi(request) });
  const user = userEvent.setup();
  return { user, request };
}
