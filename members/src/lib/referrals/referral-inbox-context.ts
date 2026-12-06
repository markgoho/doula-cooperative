// The Referral inbox's page-scoped state, shared from the inbox layout to its
// panes through Svelte context. Feature components take these as props.
import type { ReferralsApi } from '../api/referrals-api';
import type { ReferralDetailCache } from './referral-detail-cache.svelte';
import type { ReferralListRefresh } from './referral-list-refresh.svelte';

export interface ReferralInboxContext {
  api: ReferralsApi;
  cache: ReferralDetailCache;
  listRefresh: ReferralListRefresh;
}

export const REFERRAL_INBOX_CONTEXT_KEY = Symbol('referral-inbox');
