// The signed-in Member's Doula Profile for one page (replaces the state half of
// Angular's root ProfileService). Call during component init.
import { profileApi } from '../api/profile-api';
import type { Request } from '../api/request';
import type { MemberStore } from '../members/member-store.svelte';
import { createResource } from '../resource.svelte';
import { buildImageKitDisplayUrl, IMAGEKIT_BASE_URL } from '../shared/profile-image-url';
import type { ProfileData } from '../types/profile-data';
import { memberProfileApi } from './member-profile-api';

export interface ProfileState {
  /** The profile; undefined while loading, when it failed, or when there's nothing to load. */
  readonly value: ProfileData | undefined;
  readonly loading: boolean;
  readonly error: unknown;
  /** Display URL (ImageKit, default fallback) with a cache-busting `v` param. */
  readonly imageUrl: string | undefined;
  /** Whether a custom image exists on ImageKit; true while still checking. */
  readonly hasCustomImage: boolean;
  reload(): void;
  /** Saves; resolves to the server's copy when it sends one (else the profile reloads). */
  updateProfile(data: ProfileData): Promise<ProfileData | undefined>;
  uploadImage(file: File): Promise<void>;
  deleteImage(): Promise<void>;
}

/**
 * Loads the profile only for an active member with a slug. `fetchFn` is the
 * raw fetch for the ImageKit HEAD check: never `request`, which would send the
 * ID token to a third party.
 */
export function createProfileState({
  member,
  request,
  fetchFn,
}: {
  member: MemberStore;
  request: Request;
  fetchFn: typeof fetch;
}): ProfileState {
  const resource = createResource(async (): Promise<ProfileData | undefined> => {
    const user = member.value;
    if (!user?.membershipActive || !user.slug) return undefined;
    return profileApi(request, user.slug).getProfile();
  });

  /** undefined = not yet checked (or the check failed), else whether the image exists. */
  let imageExists = $state<boolean | undefined>(undefined);
  let cacheBust = $state(Date.now());

  const profile = $derived(resource.error === undefined ? resource.value : undefined);
  const slug = $derived(member.value?.slug);

  // The backend always sets profile.image, so ask ImageKit whether a custom
  // image actually exists. Reruns after upload/delete (cache-bust changes).
  $effect(() => {
    const current = slug;
    if (!current || !profile?.image) return;
    const url = `${IMAGEKIT_BASE_URL}/doulas/${current}/${current}-profile?v=${String(cacheBust)}`;
    let stale = false;
    imageExists = undefined;
    fetchFn(url, { method: 'HEAD' }).then(
      (response) => {
        if (!stale) imageExists = response.ok;
      },
      () => {
        if (!stale) imageExists = undefined;
      },
    );
    return () => {
      stale = true;
    };
  });

  const api = () => memberProfileApi(member, request);

  return {
    get value() {
      return profile;
    },
    get loading() {
      return resource.loading;
    },
    get error() {
      return resource.error;
    },
    get imageUrl() {
      if (!slug || !profile) return undefined;
      return `${buildImageKitDisplayUrl(slug, 300, 300)}?v=${String(cacheBust)}`;
    },
    get hasCustomImage() {
      if (!profile) return false;
      return imageExists ?? true;
    },
    reload() {
      resource.reload();
    },
    async updateProfile(data) {
      const saved = await api().updateProfile(data);
      // Use the server's copy when it sends one, saving a round-trip.
      if (saved) resource.set(saved);
      else resource.reload();
      return saved;
    },
    async uploadImage(file) {
      await api().uploadImage(file);
      cacheBust = Date.now();
      imageExists = true;
    },
    async deleteImage() {
      await api().deleteImage();
      cacheBust = Date.now();
      imageExists = false;
    },
  };
}
