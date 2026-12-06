import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { referralFilter } from '../../params/referralFilter';
import { load as referralsIndexLoad } from '../../routes/(app)/referrals/+page';
import { fakeRequest } from '../testing/fake-request';
import type { ReferralDetail as ReferralDetailModel, ReferralListItem } from './referral.types';
import ReferralInboxRoutes from './testing/ReferralInboxRoutes.svelte';
import { createTestRouter } from './testing/test-router.svelte';
import { testReferralInbox } from './testing/test-referral-inbox';

const MEMBER = '/api/members/user-1';

const ROCHESTER: ReferralListItem = {
  id: 'req-1',
  submitted: new Date().toISOString(),
  estimatedDueDate: { month: '3', day: '15', year: '2027' },
  services: ['birth-doula'],
  area: 'Rochester, NY',
  responseCount: 0,
  isOpen: true,
  hiredBadge: false,
};

const BUFFALO: ReferralListItem = {
  id: 'req-2',
  submitted: new Date().toISOString(),
  estimatedDueDate: { month: '5', day: '2', year: '2027' },
  services: ['postpartum-doula'],
  area: 'Buffalo, NY',
  responseCount: 0,
  isOpen: true,
  hiredBadge: false,
};

const REFERRALS = [ROCHESTER, BUFFALO];

function toDetail(item: ReferralListItem, firstName: string): ReferralDetailModel {
  return {
    id: item.id,
    firstName,
    zipcode: '',
    area: item.area,
    prefersSpanish: false,
    responseCount: item.responseCount,
    estimatedDueDate: item.estimatedDueDate,
    services: item.services,
    birthLocation: '',
    otherInfo: '',
    insurance: [],
    submitted: item.submitted,
    isOpen: item.isOpen,
    outreachSender: { name: 'Dana Doula', email: 'dana@example.com' },
    hiredBadge: item.hiredBadge,
  };
}

const DETAILS: Record<string, ReferralDetailModel> = {
  'req-1': toDetail(ROCHESTER, 'Maya'),
  'req-2': toDetail(BUFFALO, 'Ana'),
};

/** Where `/referrals` sends you: its load() throws SvelteKit's redirect. */
function redirectOfReferralsIndex(): string {
  try {
    referralsIndexLoad();
  } catch (thrown) {
    return (thrown as { location: string }).location;
  }
  throw new Error('/referrals did not redirect');
}

function setup({ url = '/referrals/open' }: { url?: string } = {}) {
  let list: unknown = { referrals: REFERRALS, showsAllReferrals: false };
  let sent: unknown;
  /** From here on, detail requests never answer: only cached details can show. */
  let detailsStalled = false;
  const detail = (id: string) => () =>
    detailsStalled ? new Promise(() => {}) : structuredClone(DETAILS[id]);
  const request = fakeRequest({
    [`GET ${MEMBER}/referrals`]: () => list,
    [`GET ${MEMBER}/referrals/req-1`]: detail('req-1'),
    [`GET ${MEMBER}/referrals/req-2`]: detail('req-2'),
    [`POST ${MEMBER}/referrals/req-1/outreach`]: () => sent,
  });
  const router = createTestRouter(url);

  render(ReferralInboxRoutes, { inbox: testReferralInbox(request), router });
  const user = userEvent.setup();

  const callsTo = (method: string, path: string) =>
    request.mock.calls.filter(([m, p]) => m === method && p === path);

  return {
    user,
    router,
    /** How many times the inbox list was fetched. */
    listFetches: () => callsTo('GET', `${MEMBER}/referrals`).length,
    detailFetches: (id: string) => callsTo('GET', `${MEMBER}/referrals/${id}`).length,
    stallDetailRequests: () => {
      detailsStalled = true;
    },
    answerList: (next: unknown) => {
      list = next;
    },
    answerOutreach: (next: unknown) => {
      sent = next;
    },
  };
}

describe('Referral inbox routing', () => {
  it('redirects /referrals to the Open filter with an empty pane', async () => {
    expect(redirectOfReferralsIndex()).toBe('/referrals/open');

    const { router } = setup({ url: redirectOfReferralsIndex() });
    expect(router.pathname).toBe('/referrals/open');
    expect(await screen.findByRole('link', { name: /Rochester, NY/ })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open (2)' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Select a referral to see its details.')).toBeInTheDocument();
  });

  it('matches only known filters, so an unknown slug never renders the inbox', () => {
    expect(['open', 'my-outreach', 'needs-outcome', 'all'].map(referralFilter)).toEqual([
      'open',
      'my-outreach',
      'needs-outcome',
      'all',
    ]);
    expect(referralFilter('closed')).toBeUndefined();

    setup({ url: '/referrals/closed' });
    expect(screen.queryByRole('heading', { name: 'Referrals' })).toBeNull();
  });

  it('shows the filter named by /referrals/:filter', async () => {
    setup({ url: '/referrals/my-outreach' });
    expect(await screen.findByText("You haven't sent Outreach yet.")).toBeVisible();
    expect(screen.getByRole('link', { name: 'My Outreach (0)' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('switches filter without fetching the list again, and back returns to the previous filter', async () => {
    const { user, router, listFetches } = setup({ url: '/referrals/open' });
    await screen.findByRole('link', { name: /Rochester, NY/ });

    await user.click(screen.getByRole('link', { name: 'My Outreach (0)' }));

    expect(await screen.findByText("You haven't sent Outreach yet.")).toBeVisible();
    expect(router.pathname).toBe('/referrals/my-outreach');
    expect(listFetches()).toBe(1);

    router.back();

    expect(await screen.findByRole('link', { name: /Rochester, NY/ })).toBeVisible();
    expect(router.pathname).toBe('/referrals/open');
    expect(screen.getByRole('link', { name: 'Open (2)' })).toHaveAttribute('aria-current', 'page');
    expect(listFetches()).toBe(1);
  });

  it('selects the Referral named by /referrals/:filter/:id', async () => {
    setup({ url: '/referrals/open/req-2' });
    expect(await screen.findByRole('heading', { name: 'Ana · Buffalo, NY' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Buffalo, NY/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: /Rochester, NY/ })).not.toHaveAttribute('aria-current');
  });

  it('switches the pane when another row is chosen, keeping the list loaded', async () => {
    const { user, listFetches } = setup({ url: '/referrals/open/req-1' });
    await screen.findByRole('heading', { name: 'Maya · Rochester, NY' });

    await user.click(screen.getByRole('link', { name: /Buffalo, NY/ }));

    expect(await screen.findByRole('heading', { name: 'Ana · Buffalo, NY' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Maya · Rochester, NY' })).toBeNull();
    expect(listFetches()).toBe(1);
  });

  it('marks the row as reached out after sending Outreach from the pane', async () => {
    const { user, listFetches, answerList, answerOutreach } = setup({
      url: '/referrals/open/req-1',
    });
    await screen.findByRole('heading', { name: 'Maya · Rochester, NY' });
    const sentAt = new Date().toISOString();
    answerOutreach({
      outreach: { sentAt },
      contact: { fullName: 'Maya Lopez', email: 'maya@example.com', phone: '555-0100' },
      copySent: true,
    });
    answerList({
      referrals: [{ ...ROCHESTER, responseCount: 1, outreach: { sentAt } }, BUFFALO],
      showsAllReferrals: false,
    });

    await user.click(screen.getByRole('button', { name: 'Send Outreach' }));

    expect(await screen.findByRole('heading', { name: 'Maya Lopez' })).toBeVisible();
    const row = screen.getByRole('link', { name: /Rochester, NY/ });
    await vi.waitFor(() => {
      expect(row).toHaveTextContent('You reached out');
    });
    expect(listFetches()).toBe(2);
  });

  describe('switching between Referrals', () => {
    it('shows open Referrals at once, never a loading message', async () => {
      const { user, detailFetches, stallDetailRequests } = setup({
        url: '/referrals/open/req-1',
      });
      await screen.findByRole('heading', { name: 'Maya · Rochester, NY' });
      await vi.waitFor(() => {
        expect(detailFetches('req-2')).toBeGreaterThan(0);
      });
      stallDetailRequests();

      await user.click(screen.getByRole('link', { name: /Buffalo, NY/ }));
      expect(await screen.findByRole('heading', { name: 'Ana · Buffalo, NY' })).toBeVisible();
      expect(screen.queryByText('Loading referral...')).toBeNull();

      await user.click(screen.getByRole('link', { name: /Rochester, NY/ }));
      expect(await screen.findByRole('heading', { name: 'Maya · Rochester, NY' })).toBeVisible();
      expect(screen.queryByText('Loading referral...')).toBeNull();
    });

    it('moves focus to the chosen Referral and starts its composer fresh', async () => {
      const { user } = setup({ url: '/referrals/open/req-1' });
      await screen.findByRole('heading', { name: 'Maya · Rochester, NY' });
      const message = screen.getByRole('textbox', { name: /message/i });
      await user.clear(message);
      await user.type(message, 'A draft for Maya');

      await user.click(screen.getByRole('link', { name: /Buffalo, NY/ }));

      const heading = await screen.findByRole('heading', { name: 'Ana · Buffalo, NY' });
      await vi.waitFor(() => {
        expect(heading).toHaveFocus();
      });
      expect(screen.getByRole('textbox', { name: /message/i })).not.toHaveValue('A draft for Maya');
    });

    it('keeps sent Outreach when returning to a Referral', async () => {
      const { user, answerOutreach, stallDetailRequests } = setup({
        url: '/referrals/open/req-1',
      });
      await screen.findByRole('heading', { name: 'Maya · Rochester, NY' });
      answerOutreach({
        outreach: { sentAt: new Date().toISOString() },
        contact: { fullName: 'Maya Lopez', email: 'maya@example.com', phone: '555-0100' },
      });
      await user.click(screen.getByRole('button', { name: 'Send Outreach' }));
      await screen.findByRole('heading', { name: 'Maya Lopez' });
      stallDetailRequests();

      await user.click(screen.getByRole('link', { name: /Buffalo, NY/ }));
      await screen.findByRole('heading', { name: 'Ana · Buffalo, NY' });
      await user.click(screen.getByRole('link', { name: /Rochester, NY/ }));

      expect(await screen.findByRole('heading', { name: 'Maya Lopez' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Send Outreach' })).toBeNull();
    });
  });
});
