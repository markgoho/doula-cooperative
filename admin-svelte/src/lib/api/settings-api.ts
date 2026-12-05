import type { ReferralPortalSettings } from '../api-types/admin-settings-api.types';
import type { Request } from './request';

export interface SettingsApi {
  getReferralPortalSettings(): Promise<ReferralPortalSettings>;
  updateReferralPortalSettings(isEnabled: boolean): Promise<ReferralPortalSettings>;
}

const baseUrl = '/api/admin/settings';

export function settingsApi(request: Request): SettingsApi {
  return {
    getReferralPortalSettings: () =>
      request<ReferralPortalSettings>('GET', `${baseUrl}/referral-portal`),
    updateReferralPortalSettings: (isEnabled) =>
      request<ReferralPortalSettings>('PATCH', `${baseUrl}/referral-portal`, {
        v2Enabled: isEnabled,
      }),
  };
}
