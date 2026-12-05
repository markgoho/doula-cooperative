import type {
  ApiDraftUnclaimedProfileResponse,
  ApiDraftUnclaimedProfileSuccessResponse,
  ApiListUnclaimedProfilesResponse,
  ApiUnclaimedProfileResponse,
} from '../api-types/admin-unclaimed-profiles-api.types';
import type { ListUnclaimedProfilesResponse, UnclaimedProfile } from '../types/admin.types';
import type { Request } from './request';

export interface RefreshPaymentDatesResult {
  success: boolean;
  updatedCount: number;
  totalCount: number;
}

/** Admin API for Unclaimed (legacy membership) profiles. Emails go into paths unencoded, as the API expects. */
export interface UnclaimedApi {
  listUnclaimedProfiles(limit?: number, offset?: number): Promise<ListUnclaimedProfilesResponse>;
  getUnclaimedProfile(email: string): Promise<UnclaimedProfile>;
  deleteUnclaimedProfile(email: string): Promise<{ success: boolean }>;
  updateEmail(email: string, newEmail: string): Promise<{ success: boolean }>;
  draftUnclaimedProfile(email: string): Promise<ApiDraftUnclaimedProfileSuccessResponse>;
  refreshPaymentDates(): Promise<RefreshPaymentDatesResult>;
}

const BASE = '/api/admin/unclaimed-profiles';

export function unclaimedApi(request: Request): UnclaimedApi {
  return {
    async listUnclaimedProfiles(limit = 100, offset = 0) {
      const parameters = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      const result = await request<ApiListUnclaimedProfilesResponse>(
        'GET',
        `${BASE}?${parameters.toString()}`,
      );
      return { profiles: result.profiles.map(toUnclaimedProfile), total: result.total };
    },

    async getUnclaimedProfile(email) {
      return toUnclaimedProfile(
        await request<ApiUnclaimedProfileResponse>('GET', `${BASE}/${email}`),
      );
    },

    deleteUnclaimedProfile(email) {
      return request<{ success: boolean }>('DELETE', `${BASE}/${email}`);
    },

    updateEmail(email, newEmail) {
      return request<{ success: boolean }>('PATCH', `${BASE}/${email}`, { newEmail });
    },

    async draftUnclaimedProfile(email) {
      const result = await request<ApiDraftUnclaimedProfileResponse>(
        'POST',
        `${BASE}/${email}/draft`,
        {},
      );
      if ('error' in result) throw new Error(result.error);
      return result;
    },

    refreshPaymentDates() {
      return request<RefreshPaymentDatesResult>('POST', `${BASE}/refresh-payment-dates`, {});
    },
  };
}

function toUnclaimedProfile(profile: ApiUnclaimedProfileResponse): UnclaimedProfile {
  return {
    email: profile.email,
    name: profile.name,
    subscriptionStart: new Date(profile.subscriptionStart),
    ...(profile.slug !== undefined && { slug: profile.slug }),
    ...(profile.lastPayment !== undefined && { lastPayment: new Date(profile.lastPayment) }),
    ...(profile.nextPayment !== undefined && { nextPayment: new Date(profile.nextPayment) }),
  };
}
