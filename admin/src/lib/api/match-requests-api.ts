import type { ListMatchRequestsResponse, MatchRequestDetail } from '../types/admin.types';
import type { Request } from './request';

const BASE_URL = '/api/admin/match-requests';

export type MatchRequestStatusFilter = 'pending' | 'processed' | 'all';

export interface MatchRequestsApi {
  list(
    limit?: number,
    offset?: number,
    status?: MatchRequestStatusFilter,
  ): Promise<ListMatchRequestsResponse>;
  get(id: string): Promise<MatchRequestDetail>;
  /** `wasSent` true marks the request processed (sent to doulas); false marks it pending. */
  updateStatus(id: string, wasSent: boolean): Promise<{ success: boolean }>;
}

export function matchRequestsApi(request: Request): MatchRequestsApi {
  return {
    list: (limit = 50, offset = 0, status = 'all') => {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        status,
      });
      return request('GET', `${BASE_URL}?${params}`);
    },
    get: (id) => request('GET', `${BASE_URL}/${encodeURIComponent(id)}`),
    updateStatus: (id, wasSent) =>
      request('PATCH', `${BASE_URL}/${encodeURIComponent(id)}`, { sent: wasSent }),
  };
}
