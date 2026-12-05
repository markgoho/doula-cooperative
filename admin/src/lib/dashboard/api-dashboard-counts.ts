import { matchRequestsApi } from '../api/match-requests-api';
import { membersApi } from '../api/members-api';
import { messagesApi } from '../api/messages-api';
import type { Request } from '../api/request';
import { unclaimedApi } from '../api/unclaimed-api';
import type { DashboardCounts } from './dashboard-counts';

/** The real dashboard totals, from the same list endpoints the area pages use. */
export function apiDashboardCounts(request: Request): DashboardCounts {
  return {
    totalMembers: async () => (await membersApi(request).listMembers()).total,
    totalUnclaimed: async () => (await unclaimedApi(request).listUnclaimedProfiles()).total,
    pendingMatchRequests: async () =>
      (await matchRequestsApi(request).list(100, 0, 'all')).pendingCount,
    pendingMessages: async () => (await messagesApi(request).list(100, 0, 'all')).pendingCount,
  };
}
