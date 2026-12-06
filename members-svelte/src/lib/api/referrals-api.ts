import { MembershipRequiredError } from '../referrals/membership-required-error';
import { ReferralNotOpenError } from '../referrals/referral-not-open-error';
import { ReferralPortalDisabledError } from '../referrals/referral-portal-disabled-error';
import type {
  OfflineResponseRow,
  ReferralDetail,
  ReferralDoula,
  ReferralList,
  ReferralOutcome,
  ReferralOutcomeState,
  SentOutreach,
} from '../referrals/referral.types';
import { ApiError } from './api-error';
import type { Request } from './request';
import { NETWORK_MESSAGE, userFacingError } from './user-facing-error';

const SESSION_EXPIRED = 'Your session has expired. Please sign in again.';
const OUTCOME_SAVE_FAILED = "Your outcome wasn't saved. Please try again.";

/** 403: the portal switch is off, or this member's membership lapsed. */
function forbiddenError(error: ApiError): Error {
  if (error.code === 'REFERRAL_PORTAL_DISABLED')
    return new ReferralPortalDisabledError({ cause: error });
  return new MembershipRequiredError({ cause: error });
}

/** Errors for writes: network, expired session, else the server's own message, else `fallback`. */
function writeError(error: unknown, fallback: string): Error {
  if (error instanceof ApiError) {
    if (error.status === 0) return new Error(NETWORK_MESSAGE, { cause: error });
    if (error.status === 401) return new Error(SESSION_EXPIRED, { cause: error });
    if (error.serverMessage) return new Error(error.serverMessage, { cause: error });
  }
  return new Error(fallback, { cause: error });
}

export type ReferralsApi = ReturnType<typeof referralsApi>;

/**
 * Referrals as the signed-in Member (`uid`) sees them. Every method rejects
 * with a message to show; list and detail reads reject with
 * ReferralPortalDisabledError / MembershipRequiredError (403) and
 * ReferralNotOpenError (404 REFERRAL_NOT_OPEN) for the pages to render.
 */
export function referralsApi(request: Request, uid: string) {
  const memberPath = `/api/members/${encodeURIComponent(uid)}`;
  const referralPath = (id: string) => `${memberPath}/referrals/${encodeURIComponent(id)}`;

  async function saveOutcome(
    url: string,
    outcome?: ReferralOutcome,
  ): Promise<ReferralOutcomeState> {
    try {
      return outcome === undefined
        ? await request<ReferralOutcomeState>('DELETE', url)
        : await request<ReferralOutcomeState>('PUT', url, { outcome });
    } catch (error) {
      console.error('Failed to save Referral Outcome', { uid, url, error });
      throw writeError(error, OUTCOME_SAVE_FAILED);
    }
  }

  const legacyOutcomePath = (id: string, legacyId: string) =>
    `${referralPath(id)}/offline-responses/legacy/${encodeURIComponent(legacyId)}/outcome`;

  return {
    async listReferrals(): Promise<ReferralList> {
      try {
        const response = await request<Partial<ReferralList>>('GET', `${memberPath}/referrals`);
        return {
          referrals: response.referrals ?? [],
          showsAllReferrals: response.showsAllReferrals === true,
        };
      } catch (error) {
        console.error('Failed to load referrals', { uid, error });
        if (error instanceof ApiError && error.status === 403) throw forbiddenError(error);
        throw userFacingError(
          error,
          {
            0: NETWORK_MESSAGE,
            401: SESSION_EXPIRED,
            404: 'Member account not found. Please contact support.',
          },
          'Failed to load referrals. Please try again.',
        );
      }
    },

    async getReferral(id: string): Promise<ReferralDetail> {
      try {
        return await request<ReferralDetail>('GET', referralPath(id));
      } catch (error) {
        console.error('Failed to load referral', { uid, id, error });
        if (error instanceof ApiError && error.status === 403) throw forbiddenError(error);
        if (
          error instanceof ApiError &&
          error.status === 404 &&
          error.code === 'REFERRAL_NOT_OPEN'
        ) {
          throw new ReferralNotOpenError({ cause: error });
        }
        throw userFacingError(
          error,
          {
            0: NETWORK_MESSAGE,
            401: SESSION_EXPIRED,
            404: 'Referral not found.',
            422: 'Invalid referral link. Please check the URL and try again.',
          },
          'Failed to load referral. Please try again.',
        );
      }
    },

    /**
     * Send your one Outreach on a Referral. Resolves once the email was accepted,
     * with the sent time and the requester's now-revealed contact details.
     */
    async sendOutreach(id: string, message: string): Promise<SentOutreach> {
      try {
        return await request<SentOutreach>('POST', `${referralPath(id)}/outreach`, { message });
      } catch (error) {
        console.error('Failed to send Outreach', { uid, id, error });
        throw writeError(
          error,
          "Your message wasn't sent, and nothing was shared. Please try again.",
        );
      }
    },

    /** Set or change your Referral Outcome. Resolves with it and the current hired badge. */
    setOutcome: (id: string, outcome: ReferralOutcome) =>
      saveOutcome(`${referralPath(id)}/outcome`, outcome),

    /** Clear your Referral Outcome. Resolves with the current hired badge. */
    clearOutcome: (id: string) => saveOutcome(`${referralPath(id)}/outcome`),

    /** Set a not-yet-migrated doula's Outcome on their Offline Response (Referral Coordinator only). */
    setLegacyOutcome: (id: string, legacyId: string, outcome: ReferralOutcome) =>
      saveOutcome(legacyOutcomePath(id, legacyId), outcome),

    /** Clear a not-yet-migrated doula's Outcome. */
    clearLegacyOutcome: (id: string, legacyId: string) =>
      saveOutcome(legacyOutcomePath(id, legacyId)),

    /** Members and Unclaimed Legacy Memberships to name in an Offline Response (Referral Coordinator only). */
    async listReferralDoulas(): Promise<ReferralDoula[]> {
      try {
        const { doulas } = await request<{ doulas: ReferralDoula[] }>(
          'GET',
          `${memberPath}/referral-doulas`,
        );
        return doulas;
      } catch (error) {
        console.error('Failed to load the doula list', { uid, error });
        throw writeError(error, "The doula list didn't load. Please try again.");
      }
    },

    /** Record that a doula responded outside the portal. Resolves with the new row. */
    async recordOfflineResponse(
      id: string,
      doula: Pick<ReferralDoula, 'kind' | 'id'>,
    ): Promise<OfflineResponseRow> {
      try {
        const { offlineResponse } = await request<{ offlineResponse: OfflineResponseRow }>(
          'POST',
          `${referralPath(id)}/offline-responses`,
          { kind: doula.kind, id: doula.id },
        );
        return offlineResponse;
      } catch (error) {
        console.error('Failed to record Offline Response', { uid, id, error });
        throw writeError(error, "The Offline Response wasn't saved. Please try again.");
      }
    },

    /** Delete an Offline Response you recorded. */
    async deleteOfflineResponse(
      id: string,
      doula: Pick<OfflineResponseRow, 'kind' | 'id'>,
    ): Promise<void> {
      try {
        await request(
          'DELETE',
          `${referralPath(id)}/offline-responses/${doula.kind}/${encodeURIComponent(doula.id)}`,
        );
      } catch (error) {
        console.error('Failed to delete Offline Response', { uid, id, error });
        throw writeError(error, "The Offline Response wasn't deleted. Please try again.");
      }
    },
  };
}
