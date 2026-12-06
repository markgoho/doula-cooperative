import { setContext } from 'svelte';
import type { ReferralsApi } from '../api/referrals-api';
import { createReferralDetailCache } from './referral-detail-cache.svelte';
import { createReferralListRefresh } from './referral-list-refresh.svelte';
import { REFERRAL_INBOX_CONTEXT_KEY, type ReferralInboxContext } from './referral-inbox-context';

/**
 * Creates the inbox's detail cache and list-refresh signal and puts them in
 * context for the panes. Call during the inbox layout's init: the cache holds
 * revealed contact details and dies with the layout.
 */
export function provideReferralInbox(api: ReferralsApi): ReferralInboxContext {
  const inbox: ReferralInboxContext = {
    api,
    cache: createReferralDetailCache(api),
    listRefresh: createReferralListRefresh(),
  };
  setContext(REFERRAL_INBOX_CONTEXT_KEY, inbox);
  return inbox;
}
