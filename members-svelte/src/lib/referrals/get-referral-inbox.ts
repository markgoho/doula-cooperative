import { getContext } from 'svelte';
import { REFERRAL_INBOX_CONTEXT_KEY, type ReferralInboxContext } from './referral-inbox-context';

export function getReferralInbox(): ReferralInboxContext {
  const inbox = getContext<ReferralInboxContext | undefined>(REFERRAL_INBOX_CONTEXT_KEY);
  if (!inbox) throw new Error('getReferralInbox: no provideReferralInbox() in a parent layout');
  return inbox;
}
