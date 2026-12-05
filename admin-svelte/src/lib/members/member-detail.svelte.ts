// State and actions for one member's pages (detail, profile preview, profile
// edit). Each page creates its own instance during component init.
import type { MembersApi } from '../api/members-api';
import type { ApiMemberResponse } from '../api-types/api-member-response';
import { createResource, type Resource } from '../resource.svelte';
import { actionErrorMessage } from './action-error-message';
import { fileToBase64 } from '../shared/file-to-base64';
import { buildImageKitDisplayUrl } from '../shared/profile-image-url';
import type { MemberProfile, UnlinkedProfile } from '../types/admin.types';
import type { ProfileData } from '../types/profile-data';

export interface MemberDetail {
  readonly member: Resource<ApiMemberResponse>;
  readonly errorMessage: string | undefined;

  /** Loaded on demand (loadProfile); stays undefined until then. Retry with profile.reload(). */
  readonly profile: Resource<MemberProfile | undefined>;
  readonly profileLoading: boolean;
  readonly profileErrorMessage: string | undefined;
  readonly profileImageUrl: string | undefined;
  loadProfile(member: ApiMemberResponse): void;

  /** Loads only while the member has no linked profile. */
  readonly unlinkedProfiles: Resource<UnlinkedProfile[] | undefined>;
  readonly unlinkedProfilesLoading: boolean;
  readonly unlinkedProfilesErrorMessage: string | undefined;

  readonly actionInProgress: boolean;
  readonly successMessage: string | undefined;
  actionError: string | undefined;

  activateMembership(): Promise<boolean>;
  cancelMembership(): Promise<boolean>;
  setReferralCoordinator(isReferralCoordinator: boolean): Promise<boolean>;
  refundMembership(): Promise<boolean>;
  cleanSlateDelete(): Promise<boolean>;
  toggleProfileDraft(): Promise<boolean>;
  deleteDraftProfile(): Promise<boolean>;
  linkProfile(slug: string): Promise<boolean>;
  changeSlug(newSlug: string): Promise<boolean>;

  /** Saves the profile and resolves to the saved copy (also set on `profile`). Throws on failure. */
  updateProfile(profileData: ProfileData): Promise<MemberProfile>;
  /** Throws on failure so the caller can report it next to the image controls. */
  uploadProfileImage(slug: string, file: File): Promise<void>;
  /** Throws on failure so the caller can report it next to the image controls. */
  deleteProfileImage(slug: string): Promise<void>;
}

function withWarning(message: string, warning: string | undefined): string {
  return warning ? `${message}. Warning: ${warning}` : message;
}

export function createMemberDetail(api: () => MembersApi, uid: () => string): MemberDetail {
  const member = createResource(() => api().getMember(uid()));

  let profileUid = $state<string | undefined>(undefined);
  const profile = createResource(() => {
    const target = profileUid;
    return target ? api().readMemberProfile(target) : Promise.resolve(undefined);
  });

  const needsUnlinkedProfiles = $derived(member.value !== undefined && !member.value.slug);
  const unlinkedProfiles = createResource(() =>
    needsUnlinkedProfiles ? api().listUnlinkedProfiles() : Promise.resolve(undefined),
  );

  // Bumped after an image upload or delete so the CDN and the browser both
  // re-fetch instead of showing the previous photo.
  let imageCacheBust = $state(Date.now());
  const profileImageUrl = $derived.by(() => {
    const slug = member.value?.slug;
    if (!profile.value || !slug) return;
    return `${buildImageKitDisplayUrl(slug, 300, 300)}?v=${imageCacheBust}`;
  });

  let actionInProgress = $state(false);
  let successMessage = $state<string | undefined>(undefined);
  let actionError = $state<string | undefined>(undefined);

  /** Runs one admin action; `action` returns the success message. Resolves true on success. */
  async function run(
    action: () => Promise<string>,
    failure: (error: unknown) => string,
    logLabel: string,
  ): Promise<boolean> {
    actionInProgress = true;
    successMessage = undefined;
    actionError = undefined;
    try {
      successMessage = await action();
      return true;
    } catch (error) {
      console.error(`Error ${logLabel}:`, error);
      actionError = failure(error);
      return false;
    } finally {
      actionInProgress = false;
    }
  }

  return {
    member,
    get errorMessage() {
      return member.error ? 'Failed to load member details. Please try again.' : undefined;
    },

    profile,
    get profileLoading() {
      return profileUid !== undefined && profile.loading;
    },
    get profileErrorMessage() {
      return profile.error ? 'Failed to load profile content. Please try again.' : undefined;
    },
    get profileImageUrl() {
      return profileImageUrl;
    },
    loadProfile(target) {
      // Write-only, so effects that call this do not depend on profileUid.
      if (target.profileCreatedAt) profileUid = target.uid;
    },

    unlinkedProfiles,
    get unlinkedProfilesLoading() {
      return needsUnlinkedProfiles && unlinkedProfiles.loading;
    },
    get unlinkedProfilesErrorMessage() {
      return unlinkedProfiles.error
        ? 'Failed to load unlinked profiles. Please try again.'
        : undefined;
    },

    get actionInProgress() {
      return actionInProgress;
    },
    get successMessage() {
      return successMessage;
    },
    get actionError() {
      return actionError;
    },
    set actionError(message) {
      actionError = message;
    },

    activateMembership: () =>
      run(
        async () => {
          await api().activateMembership(uid());
          member.reload();
          return 'Membership activated successfully';
        },
        () => 'Failed to activate membership.',
        'activating membership',
      ),

    cancelMembership: () =>
      run(
        async () => {
          await api().cancelMembership(uid());
          member.reload();
          return 'Membership cancellation scheduled';
        },
        () => 'Failed to cancel membership.',
        'canceling membership',
      ),

    setReferralCoordinator: (isReferralCoordinator) =>
      run(
        async () => {
          await api().setReferralCoordinator(uid(), isReferralCoordinator);
          member.reload();
          return isReferralCoordinator
            ? 'Referral Coordinator role granted'
            : 'Referral Coordinator role revoked';
        },
        () =>
          isReferralCoordinator
            ? 'Failed to grant the Referral Coordinator role.'
            : 'Failed to revoke the Referral Coordinator role.',
        'updating Referral Coordinator role',
      ),

    refundMembership: () =>
      run(
        async () => {
          const result = await api().refundMembership(uid());
          member.reload();
          return withWarning('Membership refunded successfully', result.refundResult.warning);
        },
        () => 'Failed to refund membership.',
        'refunding membership',
      ),

    cleanSlateDelete: () =>
      run(
        async () => {
          const result = await api().cleanSlateDelete(uid());
          return result.warning
            ? `User completely removed. Warning: ${result.warning}`
            : 'User completely removed from all systems';
        },
        () => 'Failed to perform clean slate delete.',
        'performing clean slate delete',
      ),

    toggleProfileDraft: () =>
      run(
        async () => {
          const result = await api().toggleProfileDraft(uid());
          profile.reload();
          const statusText = result.draft ? 'unpublished (draft)' : 'published';
          return result.warning
            ? `Profile ${statusText}. Warning: ${result.warning}`
            : `Profile ${statusText} successfully`;
        },
        () => 'Failed to toggle profile draft status.',
        'toggling profile draft',
      ),

    deleteDraftProfile: () =>
      run(
        async () => {
          const result = await api().deleteDraftProfile(uid());
          member.reload();
          profileUid = undefined;
          return result.warning
            ? `Draft profile deleted. Warning: ${result.warning}`
            : 'Draft profile deleted successfully. You can now link an existing profile.';
        },
        () => 'Failed to delete draft profile.',
        'deleting draft profile',
      ),

    linkProfile: (slug) =>
      run(
        async () => {
          const result = await api().linkProfile(uid(), slug);
          member.reload();
          return result.warning
            ? `Profile "${slug}" linked and approved. Warning: ${result.warning}`
            : `Profile "${slug}" linked and approved successfully`;
        },
        () => 'Failed to link profile.',
        'linking profile',
      ),

    changeSlug: (newSlug) =>
      run(
        async () => {
          const result = await api().changeSlug(uid(), newSlug);
          member.reload();
          return result.imageMoveWarning
            ? `Slug changed from "${result.oldSlug}" to "${result.newSlug}". Warning: ${result.imageMoveWarning}`
            : `Slug changed from "${result.oldSlug}" to "${result.newSlug}" successfully`;
        },
        (error) => actionErrorMessage(error, 'Failed to change slug.'),
        'changing slug',
      ),

    async updateProfile(profileData) {
      const saved = await api().updateMemberProfile(uid(), profileData);
      profile.set(saved);
      return saved;
    },

    async uploadProfileImage(slug, file) {
      const imageData = await fileToBase64(file);
      await api().uploadMemberProfileImage(slug, imageData, file.type);
      imageCacheBust = Date.now();
    },

    async deleteProfileImage(slug) {
      await api().deleteMemberProfileImage(slug);
      imageCacheBust = Date.now();
    },
  };
}
