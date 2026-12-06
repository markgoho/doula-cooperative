import type { ApiMemberResponse } from '../api-types/api-member-response';
import type { Member } from '../types/member';

const DATE_FIELDS = [
  'subscriptionStart',
  'membershipExpiresAt',
  'profileCreatedAt',
  'profileApprovedAt',
  'lastPayment',
  'nextPayment',
  'newsletterSubscribedAt',
  'newsletterUnsubscribedAt',
] as const;

const PLAIN_FIELDS = [
  'name',
  'membershipActive',
  'slug',
  'stripeCustomerId',
  'stripeSubscriptionId',
  'subscriptionStatus',
  'newsletterSubscribed',
  'referralPortalAvailable',
  'referralNotificationsEnabled',
] as const;

/** Converts the API's member (ISO date strings) to a Member (Dates), keeping absent fields absent. */
export function memberFromApi(api: ApiMemberResponse): Member {
  const member: Member = {
    uid: api.uid,
    email: api.email,
    createdAt: new Date(api.createdAt),
    isAdmin: api.isAdmin,
  };
  for (const field of DATE_FIELDS) {
    const value = api[field];
    if (value !== undefined) member[field] = new Date(value);
  }
  for (const field of PLAIN_FIELDS) {
    const value = api[field];
    if (value !== undefined) Object.assign(member, { [field]: value });
  }
  return member;
}
