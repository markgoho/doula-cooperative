import { render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { settingsApi } from '../api/settings-api';
import { fakeRequest } from '../testing/fake-request';
import Dashboard from './Dashboard.svelte';
import type { DashboardCounts } from './dashboard-counts';

describe('Dashboard', () => {
  it('shows the title and every area card', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Admin Dashboard', level: 1 })).toBeVisible();
    for (const name of [
      'Members',
      'Unclaimed Profiles',
      'Match Requests',
      'Messages',
      'Analytics',
      'Settings',
      'Content',
    ]) {
      expect(screen.getByRole('heading', { name, level: 2 })).toBeVisible();
    }
    expect(screen.getAllByText('Coming Soon')).toHaveLength(2);
  });

  it('links each live card to its page', () => {
    setup();

    expect(cardLink('Members')).toHaveAttribute('href', '/members');
    expect(cardLink('Unclaimed Profiles')).toHaveAttribute('href', '/unclaimed');
    expect(cardLink('Match Requests')).toHaveAttribute('href', '/match-requests');
    expect(cardLink('Messages')).toHaveAttribute('href', '/messages');
    expect(cardLink('Analytics')).toHaveAttribute('href', '/analytics');
  });

  it('shows each total once it loads', async () => {
    setup({
      totals: { totalMembers: 5, totalUnclaimed: 77, pendingMatchRequests: 3, pendingMessages: 4 },
    });

    expect(await within(cardLink('Members')).findByText('5')).toBeVisible();
    expect(await within(cardLink('Unclaimed Profiles')).findByText('77')).toBeVisible();
    expect(await within(cardLink('Match Requests')).findByText('3')).toBeVisible();
    expect(await within(cardLink('Messages')).findByText('4')).toBeVisible();
  });

  it('shows 0 for a total that fails, without affecting the others', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setup({
      totals: { totalUnclaimed: 77 },
      failing: 'totalMembers',
    });

    expect(await within(cardLink('Unclaimed Profiles')).findByText('77')).toBeVisible();
    expect(within(cardLink('Members')).getByText('0')).toBeVisible();
  });
});

function cardLink(heading: string) {
  return screen.getByRole('heading', { name: heading, level: 2 }).closest('a') as HTMLElement;
}

function setup({
  totals = {},
  failing,
}: {
  totals?: Partial<Record<keyof DashboardCounts, number>>;
  failing?: keyof DashboardCounts;
} = {}) {
  const count = (key: keyof DashboardCounts) => async () => {
    if (key === failing) throw new Error('boom');
    return totals[key] ?? 0;
  };
  const loadCounts: DashboardCounts = {
    totalMembers: count('totalMembers'),
    totalUnclaimed: count('totalUnclaimed'),
    pendingMatchRequests: count('pendingMatchRequests'),
    pendingMessages: count('pendingMessages'),
  };
  const request = fakeRequest({
    'GET /api/admin/settings/referral-portal': { v2Enabled: false },
  });
  render(Dashboard, { loadCounts, settings: settingsApi(request) });
}
