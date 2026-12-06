/**
 * Lets the Referral pane tell the inbox list to reload after a change
 * (such as sent Outreach) so the row's state and counts stay current.
 */
export interface ReferralListRefresh {
  /** Bumps whenever the list should reload. */
  readonly version: number;
  request(): void;
}

export function createReferralListRefresh(): ReferralListRefresh {
  let version = $state(0);
  return {
    get version() {
      return version;
    },
    request() {
      version++;
    },
  };
}
