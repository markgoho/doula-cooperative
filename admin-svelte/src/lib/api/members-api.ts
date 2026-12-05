import type { ApiMemberResponse } from '../api-types/api-member-response';
import type {
  ApiReadMemberProfileResponse,
  ApiUpdateMemberProfileResponse,
} from '../api-types/admin-member-profile-api.types';
import type { ApiListUnlinkedProfilesResponse } from '../api-types/admin-unlinked-profiles-api.types';
import type { ListMembersResponse, MemberProfile, UnlinkedProfile } from '../types/admin.types';
import type { ProfileData } from '../types/profile-data';
import type { Request } from './request';

const BASE_URL = '/api/admin/members';

export interface RefundMembershipResult {
  success: boolean;
  refundResult: {
    stripeRefundCreated: boolean;
    subscriptionCanceled: boolean;
    memberDeactivated: boolean;
    profileDrafted?: boolean;
    newsletterUnsubscribed?: boolean;
    warning?: string;
  };
}

export interface CleanSlateDeleteResult {
  success: boolean;
  deletedUid: string;
  subscriptionCanceled?: boolean;
  stripeCustomerDeleted?: boolean;
  newsletterUnsubscribed?: boolean;
  profileDeleted?: boolean;
  profileImageDeleted?: boolean;
  memberDocumentDeleted: boolean;
  authUserDeleted: boolean;
  warning?: string;
}

export interface ToggleProfileDraftResult {
  success: boolean;
  slug: string;
  draft: boolean;
  warning?: string;
}

export interface DeleteDraftProfileResult {
  success: boolean;
  slug: string;
  profileDeleted: boolean;
  profileImageDeleted: boolean;
  memberUpdated: boolean;
  warning?: string;
}

export interface LinkProfileResult {
  member: ApiMemberResponse;
  warning?: string;
}

export interface ChangeSlugResult {
  member: ApiMemberResponse;
  oldSlug: string;
  newSlug: string;
  imageMoveWarning?: string;
}

export interface MembersApi {
  listMembers(): Promise<ListMembersResponse>;
  getMember(uid: string): Promise<ApiMemberResponse>;
  updateMember(uid: string, updates: Partial<ApiMemberResponse>): Promise<{ success: boolean }>;
  /** Sends only this claim: the server merges claims and leaves `admin` untouched. */
  setReferralCoordinator(
    uid: string,
    isReferralCoordinator: boolean,
  ): Promise<{ success: boolean; uid: string }>;
  activateMembership(
    uid: string,
    subscriptionStart?: string,
    membershipExpiresAt?: string,
  ): Promise<{ success: boolean }>;
  cancelMembership(uid: string): Promise<{ success: boolean }>;
  extendMembership(uid: string, newExpirationDate: string): Promise<{ success: boolean }>;
  /** Admin endpoint: reads Firestore directly, so drafts are visible. */
  readMemberProfile(uid: string): Promise<MemberProfile>;
  updateMemberProfile(uid: string, profileData: ProfileData): Promise<MemberProfile>;
  uploadMemberProfileImage(slug: string, imageData: string, mimeType: string): Promise<void>;
  deleteMemberProfileImage(slug: string): Promise<void>;
  refundMembership(uid: string, reason?: string): Promise<RefundMembershipResult>;
  cleanSlateDelete(uid: string): Promise<CleanSlateDeleteResult>;
  toggleProfileDraft(uid: string): Promise<ToggleProfileDraftResult>;
  deleteDraftProfile(uid: string): Promise<DeleteDraftProfileResult>;
  listUnlinkedProfiles(): Promise<UnlinkedProfile[]>;
  linkProfile(uid: string, slug: string): Promise<LinkProfileResult>;
  changeSlug(uid: string, newSlug: string): Promise<ChangeSlugResult>;
}

interface ApiErrorResponse {
  error: string;
}

interface ApiLinkProfileSuccessResponse {
  success: true;
  member: ApiMemberResponse;
  offlineResponsesCarried: boolean;
  warning?: string;
}

interface ApiChangeSlugSuccessResponse {
  success: true;
  member: ApiMemberResponse;
  oldSlug: string;
  newSlug: string;
  imageMoveWarning?: string;
}

function isApiErrorResponse(response: unknown): response is ApiErrorResponse {
  return (
    typeof response === 'object' &&
    response !== null &&
    'error' in response &&
    typeof response.error === 'string'
  );
}

/** Some endpoints answer 200 with an `{ error }` body; treat that as a failure. */
function assertApiSuccess<TResponse extends object>(
  response: TResponse | ApiErrorResponse,
): TResponse {
  if (isApiErrorResponse(response)) throw new Error(response.error);
  return response;
}

function toMemberProfile(profile: ProfileData, slug: string): MemberProfile {
  return {
    title: profile.title,
    bio: profile.bio,
    ...(profile.credentials !== undefined && { credentials: profile.credentials }),
    ...(profile.pronouns !== undefined && { pronouns: profile.pronouns }),
    ...(profile.tags !== undefined && { tags: profile.tags }),
    ...(profile.contact !== undefined && { contact: profile.contact }),
    ...(profile.draft !== undefined && { draft: profile.draft }),
    ...(profile.image !== undefined && { image: profile.image }),
    slug,
  };
}

export function membersApi(request: Request): MembersApi {
  return {
    listMembers: () => request('GET', BASE_URL),
    getMember: (uid) => request('GET', `${BASE_URL}/${uid}`),
    updateMember: (uid, updates) => request('PATCH', `${BASE_URL}/${uid}`, updates),
    setReferralCoordinator: (uid, isReferralCoordinator) =>
      request('PATCH', `${BASE_URL}/${uid}/claims`, {
        referralCoordinator: isReferralCoordinator,
      }),
    activateMembership: (uid, subscriptionStart, membershipExpiresAt) =>
      request('POST', `${BASE_URL}/${uid}/membership/activate`, {
        ...(subscriptionStart !== undefined && { subscriptionStart }),
        ...(membershipExpiresAt !== undefined && { membershipExpiresAt }),
      }),
    cancelMembership: (uid) => request('POST', `${BASE_URL}/${uid}/membership/cancel`, {}),
    extendMembership: (uid, newExpirationDate) =>
      request('POST', `${BASE_URL}/${uid}/membership/extend`, { newExpirationDate }),
    readMemberProfile: async (uid) => {
      const response = await request<ApiReadMemberProfileResponse>(
        'GET',
        `${BASE_URL}/${uid}/profile`,
      );
      return toMemberProfile(response.profile, response.slug);
    },
    updateMemberProfile: async (uid, profileData) => {
      const response = await request<ApiUpdateMemberProfileResponse>(
        'PUT',
        `${BASE_URL}/${uid}/profile`,
        profileData,
      );
      return toMemberProfile(response.profile, response.slug);
    },
    uploadMemberProfileImage: async (slug, imageData, mimeType) => {
      await request('POST', `/api/profiles/${slug}/image`, { imageData, mimeType });
    },
    deleteMemberProfileImage: async (slug) => {
      await request('DELETE', `/api/profiles/${slug}/image`);
    },
    refundMembership: (uid, reason) =>
      request('POST', `${BASE_URL}/${uid}/membership/refund`, {
        ...(reason !== undefined && { reason }),
      }),
    cleanSlateDelete: (uid) => request('POST', `${BASE_URL}/${uid}/clean-slate`, {}),
    toggleProfileDraft: (uid) => request('POST', `${BASE_URL}/${uid}/profile/toggle-draft`, {}),
    deleteDraftProfile: (uid) => request('POST', `${BASE_URL}/${uid}/profile/delete-draft`, {}),
    listUnlinkedProfiles: async () => {
      const response = await request<ApiListUnlinkedProfilesResponse | ApiErrorResponse>(
        'GET',
        `${BASE_URL}/unlinked-profiles`,
      );
      return assertApiSuccess(response).profiles.map(({ slug, title, email, createdAt }) => ({
        slug,
        title,
        email,
        createdAt,
      }));
    },
    linkProfile: async (uid, slug) => {
      const response = await request<ApiLinkProfileSuccessResponse | ApiErrorResponse>(
        'POST',
        `${BASE_URL}/${uid}/profile/link`,
        { slug },
      );
      const { member, warning } = assertApiSuccess(response);
      return { member, ...(warning !== undefined && { warning }) };
    },
    changeSlug: async (uid, newSlug) => {
      const response = await request<ApiChangeSlugSuccessResponse | ApiErrorResponse>(
        'POST',
        `${BASE_URL}/${uid}/profile/change-slug`,
        { newSlug },
      );
      const result = assertApiSuccess(response);
      return {
        member: result.member,
        oldSlug: result.oldSlug,
        newSlug: result.newSlug,
        ...(result.imageMoveWarning !== undefined && {
          imageMoveWarning: result.imageMoveWarning,
        }),
      };
    },
  };
}
