import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { analyticsApi } from '../api/analytics-api';
import { fakeRequest } from '../testing/fake-request';
import Analytics from './Analytics.svelte';
import { cachedAnalyticsApi } from './cached-analytics-api';

const routes = {
  'GET /api/analytics/member-signups': {
    days: [
      { date: '2026-06-01', count: 2 },
      { date: '2026-06-02', count: 1 },
    ],
  },
  'GET /api/analytics/cost-offset-rate': { withOffset: 4, total: 10, rate: 0.4 },
  'GET /api/analytics/match-request-locations': {
    locations: [
      { zip: '14620', city: 'Rochester', state: 'NY', lat: 43.13, lng: -77.61, count: 5 },
    ],
    unmapped: 2,
  },
  'GET /api/analytics/top-pages': { pages: [{ title: 'Home', path: '/', views: 800 }] },
};

const cards = {
  signups: {
    route: 'GET /api/analytics/member-signups',
    error: 'Failed to load member signups.',
    loaded: () => screen.findByRole('img', { name: 'Daily member signups this month' }),
  },
  costOffset: {
    route: 'GET /api/analytics/cost-offset-rate',
    error: 'Failed to load cost offset data.',
    loaded: () => screen.findByText('4 of 10 (40%)'),
  },
  map: {
    route: 'GET /api/analytics/match-request-locations',
    error: 'Failed to load match request locations.',
    loaded: () => screen.findByText('2 request(s) could not be mapped (unknown ZIP code).'),
  },
  topPages: {
    route: 'GET /api/analytics/top-pages',
    error: 'Failed to load top pages.',
    loaded: () => screen.findByText('800 views'),
  },
};

describe('Analytics', () => {
  it('renders the three sections with every card loaded', async () => {
    setup();

    expect(screen.getByRole('heading', { level: 1, name: 'Analytics' })).toBeVisible();
    for (const name of ['Membership', 'Match Requests', 'Website']) {
      expect(screen.getByRole('region', { name })).toBeVisible();
    }
    for (const card of Object.values(cards)) {
      expect(await card.loaded()).toBeVisible();
    }
    expect(screen.getByText(/selected a Cost Offset in the last 30 days/)).toBeVisible();
    expect(screen.getByLabelText('Map of match request locations')).toBeInTheDocument();
  });

  it('reuses loaded data when revisited', async () => {
    const request = fakeRequest(routes);
    const first = render(Analytics, { api: cachedAnalyticsApi(request) });
    expect(await screen.findByText('800 views')).toBeVisible();
    first.unmount();

    render(Analytics, { api: cachedAnalyticsApi(request) });

    expect(await screen.findByText('800 views')).toBeVisible();
    for (const { route } of Object.values(cards)) {
      expect(
        request.mock.calls.filter(([method, path]) => `${method} ${path}` === route),
      ).toHaveLength(1);
    }
  });

  it('retries a failed card when revisited', async () => {
    let topPagesCalls = 0;
    const request = fakeRequest({
      ...routes,
      'GET /api/analytics/top-pages': () => {
        topPagesCalls++;
        if (topPagesCalls === 1) throw new Error('server error');
        return { pages: [{ title: 'Home', path: '/', views: 800 }] };
      },
    });
    const first = render(Analytics, { api: cachedAnalyticsApi(request) });
    expect(await screen.findByText('Failed to load top pages.')).toBeVisible();
    first.unmount();

    render(Analytics, { api: cachedAnalyticsApi(request) });

    expect(await screen.findByText('800 views')).toBeVisible();
    expect(topPagesCalls).toBe(2);
  });

  it('shows empty states when there is no data', async () => {
    setup({
      overrides: {
        'GET /api/analytics/member-signups': { days: [] },
        'GET /api/analytics/cost-offset-rate': { withOffset: 0, total: 0, rate: 0 },
        'GET /api/analytics/top-pages': { pages: [] },
      },
    });

    expect(await screen.findByText('No signups this month.')).toBeVisible();
    expect(screen.getByText('No match requests in the last 30 days.')).toBeVisible();
    expect(screen.getByText('No page data available.')).toBeVisible();
  });

  it.each(Object.entries(cards))(
    'a %s failure shows its error and leaves the other cards intact',
    async (failing, { route, error }) => {
      setup({ overrides: { [route]: new Error('server error') } });

      expect(await screen.findByText(error)).toHaveAttribute('role', 'alert');
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      for (const [name, card] of Object.entries(cards)) {
        if (name !== failing) expect(await card.loaded()).toBeVisible();
      }
    },
  );
});

function setup({ overrides = {} }: { overrides?: Record<string, unknown> } = {}) {
  const request = fakeRequest({ ...routes, ...overrides });
  render(Analytics, { api: analyticsApi(request) });
  return { request };
}
