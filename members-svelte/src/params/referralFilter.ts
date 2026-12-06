import { REFERRAL_FILTER_SLUGS } from '#lib/referrals/referral.constants.ts';
import type { ReferralFilter } from '#lib/referrals/referral.types.ts';

/**
 * Matches `/referrals/[filter]` only for a known filter slug, so an unknown
 * slug never renders the inbox with an invalid filter.
 */
export function referralFilter(param: string): ReferralFilter | undefined {
  return REFERRAL_FILTER_SLUGS.find((slug) => slug === param);
}
