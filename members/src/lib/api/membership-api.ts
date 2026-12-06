import type { ApiMemberResponse } from '../api-types/api-member-response';
import type { Member } from '../types/member';
import { ApiError } from './api-error';
import { memberFromApi } from './member-from-api';
import type { Request } from './request';
import { TIMEOUT_MESSAGE, userFacingError } from './user-facing-error';

const NOT_FOUND = 'Member account not found. Please contact support.';

/** The server's error text contains `text`. */
function says(error: ApiError, text: string): boolean {
  return error.serverMessage?.includes(text) ?? false;
}

export interface SlugAvailability {
  taken: boolean;
  /** An unowned (e.g. legacy) profile with this slug that the member might own. */
  unownedMatch?: { slug: string; title: string };
}

export type MembershipApi = ReturnType<typeof membershipApi>;

/**
 * The signed-in Member's own account (`uid`). Every method rejects with a
 * message to show the member. Methods that change the account don't reload
 * it: callers call the member store's reload() after success.
 */
export function membershipApi(request: Request, uid: string) {
  const memberPath = `/api/members/${encodeURIComponent(uid)}`;

  async function checkSlug(slug: string) {
    try {
      return await request<{ available: boolean; unownedMatch?: { slug: string; title: string } }>(
        'GET',
        `/api/profiles/slugs/check?${new URLSearchParams({ slug }).toString()}`,
      );
    } catch (error) {
      console.error('Slug availability check failed:', { slug, error });
      throw userFacingError(
        error,
        { 401: 'You must be signed in to check slug availability.', 504: TIMEOUT_MESSAGE },
        'Unable to check slug availability. Please try again.',
      );
    }
  }

  return {
    /** The member document, or undefined when it doesn't exist yet (404). Other failures reject as is. */
    async getMember(): Promise<Member | undefined> {
      try {
        return memberFromApi(await request<ApiMemberResponse>('GET', memberPath));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return undefined;
        throw error;
      }
    },

    /** Whether the slug is already taken. */
    async checkSlugExists(slug: string): Promise<boolean> {
      const result = await checkSlug(slug);
      return !result.available;
    },

    /** Slug availability, including a collision with an unowned profile the member might own. */
    async checkSlugAvailability(slug: string): Promise<SlugAvailability> {
      const result = await checkSlug(slug);
      return {
        taken: !result.available,
        ...(result.unownedMatch !== undefined && { unownedMatch: result.unownedMatch }),
      };
    },

    /** Ask an admin to link this account to an existing unowned profile. */
    async requestProfileLink(slug: string): Promise<void> {
      try {
        await request('POST', '/api/profiles/slugs/link-request', { slug });
      } catch (error) {
        console.error('Failed to request profile link:', { slug, error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to request a profile link.',
            403: 'Active membership required to request a profile link.',
            409: (e) =>
              says(e, 'already have')
                ? 'You already have a profile slug. Contact support to change it.'
                : 'This profile is no longer available to link. Please refresh and try again.',
            504: TIMEOUT_MESSAGE,
          },
          'Unable to request a profile link. Please try again.',
        );
      }
    },

    /** Set the member's profile slug. */
    async updateMemberSlug(slug: string): Promise<void> {
      try {
        await request('POST', '/api/profiles/slugs', { slug });
      } catch (error) {
        console.error('Failed to set profile slug:', { slug, error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to set a profile slug.',
            403: (e) =>
              says(e, 'membership')
                ? 'Active membership required to set profile slug.'
                : 'You do not have permission to set a profile slug.',
            404: (e) =>
              says(e, 'member') ? NOT_FOUND : 'Unable to set profile slug. Please try again.',
            409: (e) => {
              if (says(e, 'already has')) {
                return 'You already have a profile slug. Contact support to change it.';
              }
              if (says(e, 'already taken')) {
                return 'This slug is already taken. Please choose another.';
              }
              return 'Slug conflict. Please try again.';
            },
            504: TIMEOUT_MESSAGE,
          },
          'Unable to set profile slug. Please try again.',
        );
      }
    },

    async updateNewsletterPreference(subscribed: boolean): Promise<void> {
      try {
        await request('PATCH', `${memberPath}/newsletter-preference`, { subscribed });
      } catch (error) {
        console.error('Failed to update newsletter preference:', { subscribed, error });
        const invalid = 'Invalid request. Please try again.';
        throw userFacingError(
          error,
          {
            400: invalid,
            401: 'You must be signed in to update newsletter preferences.',
            403: 'You do not have permission to update newsletter preferences.',
            404: NOT_FOUND,
            422: invalid,
            504: TIMEOUT_MESSAGE,
          },
          'Unable to update newsletter preference. Please try again.',
        );
      }
    },

    /** Turn Referral Notification emails on or off. */
    async updateReferralNotifications(enabled: boolean): Promise<void> {
      try {
        await request('PATCH', `${memberPath}/referral-notifications`, { enabled });
      } catch (error) {
        console.error('Failed to update referral email preference:', { enabled, error });
        throw userFacingError(
          error,
          { 401: 'You must be signed in to change referral emails.' },
          'Unable to update referral emails. Please try again.',
        );
      }
    },

    async updateMemberName(name: string): Promise<void> {
      try {
        await request('PATCH', `${memberPath}/name`, { name });
      } catch (error) {
        console.error('Failed to update member name:', { error });
        const fallback =
          error instanceof ApiError && error.status !== 0
            ? `Unable to update your name (error ${String(error.status)}). Please try again or contact support.`
            : 'Unable to update your name. Please try again.';
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to update your name.',
            403: 'You do not have permission to update this name.',
            404: NOT_FOUND,
            422: 'Invalid name. Please check your input and try again.',
            504: TIMEOUT_MESSAGE,
          },
          fallback,
        );
      }
    },

    /** Schedule the Stripe subscription to cancel at the end of the billing period. */
    async cancelMembership(): Promise<void> {
      try {
        await request('POST', `${memberPath}/membership/cancel`, {});
      } catch (error) {
        console.error('Failed to cancel membership:', { error });
        throw userFacingError(
          error,
          {
            400: 'Unable to cancel membership online. Please contact support for assistance.',
            401: 'You must be signed in to cancel your membership.',
            403: 'You do not have permission to cancel this membership.',
            404: NOT_FOUND,
            504: TIMEOUT_MESSAGE,
          },
          'Unable to cancel membership. Please try again or contact support.',
        );
      }
    },

    /** Mark the email verified (after a password reset, which proves ownership). */
    async verifyEmail(): Promise<void> {
      try {
        await request('POST', `${memberPath}/verify-email`, {});
      } catch (error) {
        console.error('Failed to verify email:', { uid, error });
        throw userFacingError(
          error,
          {
            400: 'Email is already verified.',
            401: 'You must be signed in to verify your email.',
            403: 'You do not have permission to verify this email.',
            504: TIMEOUT_MESSAGE,
          },
          'Unable to verify email. Please try again.',
        );
      }
    },

    /** Copy the (changed) sign-in email onto the member document. */
    async syncAuthEmailToMember(): Promise<void> {
      try {
        await request('POST', `${memberPath}/sync-email`, {});
      } catch (error) {
        console.error('Failed to sync auth email to member document:', { uid, error });
        throw userFacingError(
          error,
          {
            401: 'You must be signed in to update your email.',
            403: 'You do not have permission to update your email.',
            404: NOT_FOUND,
            500: (e) => e.serverMessage,
            504: TIMEOUT_MESSAGE,
          },
          'We updated your sign-in email, but could not refresh your membership email. Please try again.',
        );
      }
    },
  };
}
