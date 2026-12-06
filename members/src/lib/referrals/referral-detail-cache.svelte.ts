import { SvelteMap } from 'svelte/reactivity';
import type { ReferralsApi } from '../api/referrals-api';
import type { ReferralDetail } from './referral.types';

/**
 * Referral details already fetched on the inbox page, so switching between
 * Referrals shows them at once while a fresh copy loads in the background.
 */
export interface ReferralDetailCache {
  /** The cached detail; reactive, so a pane reading it updates with the cache. */
  get(id: string): ReferralDetail | undefined;
  /** Store a change made on the page, such as sent Outreach or a saved Outcome. */
  set(id: string, detail: ReferralDetail): void;
  /** Fetch a fresh copy and cache it. Concurrent calls for one Referral share a request. */
  load(id: string): Promise<ReferralDetail>;
  /** Warm the cache ahead of a click. Failures surface when the Referral is opened. */
  prefetch(id: string): Promise<void>;
}

/**
 * Create it in the inbox layout, never at module level: entries hold this
 * viewer's revealed contact details and must be dropped with the page.
 */
export function createReferralDetailCache(
  api: Pick<ReferralsApi, 'getReferral'>,
): ReferralDetailCache {
  const entries = new SvelteMap<string, ReferralDetail>();
  // Bookkeeping only; nothing renders from these.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const inFlight = new Map<string, Promise<ReferralDetail>>();
  /** Bumped by each change made on the page, so an older fetch can't undo it. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  const writes = new Map<string, number>();

  /** Keep the cached object when nothing changed, so the pane isn't disturbed. */
  function store(id: string, detail: ReferralDetail): void {
    const cached = entries.get(id);
    if (cached && JSON.stringify(cached) === JSON.stringify(detail)) return;
    entries.set(id, detail);
  }

  async function fetch(id: string): Promise<ReferralDetail> {
    const writesAtStart = writes.get(id);
    try {
      const detail = await api.getReferral(id);
      // A change made on the page since this fetch started wins.
      if (writes.get(id) !== writesAtStart) return entries.get(id) ?? detail;
      store(id, detail);
      return detail;
    } finally {
      inFlight.delete(id);
    }
  }

  function load(id: string): Promise<ReferralDetail> {
    const pending = inFlight.get(id);
    if (pending) return pending;
    const request = fetch(id);
    inFlight.set(id, request);
    return request;
  }

  return {
    get: (id) => entries.get(id),
    set(id, detail) {
      writes.set(id, (writes.get(id) ?? 0) + 1);
      store(id, detail);
    },
    load,
    async prefetch(id) {
      if (entries.has(id) || inFlight.has(id)) return;
      try {
        await load(id);
      } catch {
        // Opening the Referral fetches it again and shows the error.
      }
    },
  };
}
