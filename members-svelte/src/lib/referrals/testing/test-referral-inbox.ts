import { referralsApi } from '../../api/referrals-api';
import type { Request } from '../../api/request';
import { createReferralDetailCache } from '../referral-detail-cache.svelte';
import type { ReferralInboxContext } from '../referral-inbox-context';
import { createReferralListRefresh } from '../referral-list-refresh.svelte';

/** The inbox's page-scoped state for specs, as the inbox layout builds it, for user `user-1`. */
export function testReferralInbox(request: Request): ReferralInboxContext {
  const api = referralsApi(request, 'user-1');
  return { api, cache: createReferralDetailCache(api), listRefresh: createReferralListRefresh() };
}
