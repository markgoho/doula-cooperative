import type {
  CostOffsetRateResponse,
  MatchRequestLocationsResponse,
  MemberSignupsResponse,
  TopPagesResponse,
} from '../api-types/analytics-api.types';
import type { Request } from './request';

export interface AnalyticsApi {
  getMemberSignups(): Promise<MemberSignupsResponse>;
  getCostOffsetRate(): Promise<CostOffsetRateResponse>;
  getMatchRequestLocations(): Promise<MatchRequestLocationsResponse>;
  getTopPages(): Promise<TopPagesResponse>;
}

const base = '/api/analytics';

export function analyticsApi(request: Request): AnalyticsApi {
  return {
    getMemberSignups: () => request<MemberSignupsResponse>('GET', `${base}/member-signups`),
    getCostOffsetRate: () => request<CostOffsetRateResponse>('GET', `${base}/cost-offset-rate`),
    getMatchRequestLocations: () =>
      request<MatchRequestLocationsResponse>('GET', `${base}/match-request-locations`),
    getTopPages: () => request<TopPagesResponse>('GET', `${base}/top-pages`),
  };
}
