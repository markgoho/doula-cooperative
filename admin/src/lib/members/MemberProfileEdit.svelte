<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import type { MembersApi } from '../api/members-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import { PROFILE_TAGS } from '../constants/profile-tags';
  import { extractProfileData } from '../profile/extract-profile-data';
  import { profileFormFromProfile } from '../profile/profile-form-from-profile';
  import type { ProfileFormField, ProfileFormValues } from '../profile/profile-form-values';
  import { validateProfileForm } from '../profile/validate-profile-form';
  import {
    ALLOWED_PROFILE_IMAGE_TYPES,
    MAX_PROFILE_IMAGE_SIZE,
  } from '../shared/profile-image-limits';
  import { actionErrorMessage } from './action-error-message';
  import { createMemberDetail } from './member-detail.svelte';

  let {
    api,
    uid,
    onCancel,
  }: {
    api: MembersApi;
    uid: string;
    /** Leaves the editor (back to the profile preview). */
    onCancel: () => void;
  } = $props();

  const detail = createMemberDetail(
    () => api,
    () => uid,
  );

  const member = $derived(detail.member.value);
  const profile = $derived(detail.profile.value);

  let form = $state<ProfileFormValues>({
    title: '',
    pronouns: '',
    credentials: '',
    tags: [],
    bio: '',
    businessName: '',
    phone: '',
    email: '',
    website: '',
  });
  let dirty = $state(false);
  let touched = $state<Partial<Record<ProfileFormField, boolean>>>({});

  const errors = $derived(validateProfileForm(form));
  const invalid = $derived(Object.keys(errors).length > 0);

  let loading = $state(false);
  let errorMessage = $state('');
  let successMessage = $state('');
  let imageError = $state('');
  let imageMessage = $state('');
  let imageBusy = $state(false);
  let slugPendingImageRemoval = $state<string | undefined>(undefined);

  $effect(() => {
    if (member?.slug) detail.loadProfile(member);
  });

  // Fill the form from the loaded profile unless the admin has unsaved edits.
  $effect(() => {
    const current = profile;
    if (current && !untrack(() => dirty)) form = profileFormFromProfile(current);
  });

  function touch(field: ProfileFormField) {
    touched[field] = true;
  }

  function showError(field: 'title' | 'bio' | 'email'): string | undefined {
    return touched[field] ? errors[field] : undefined;
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (invalid) {
      touched = Object.fromEntries(Object.keys(form).map((field) => [field, true]));
      errorMessage = 'Please fill in all required fields correctly.';
      return;
    }

    loading = true;
    errorMessage = '';
    successMessage = '';

    try {
      const saved = await detail.updateProfile(extractProfileData(form));
      form = profileFormFromProfile(saved);
      dirty = false;
      successMessage = 'Profile updated successfully.';
    } catch (error) {
      console.error('Error updating profile:', error);
      errorMessage = actionErrorMessage(error, 'Failed to update profile. Please try again.');
    } finally {
      loading = false;
    }
  }

  function cancel() {
    if (dirty && profile) form = profileFormFromProfile(profile);
    errorMessage = '';
    successMessage = '';
    onCancel();
  }

  async function onImageSelected(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    const slug = member?.slug;

    // Reset the input so the same file can be picked again after an error
    input.value = '';
    imageError = '';

    if (!file) return;

    if (!slug) {
      imageError = 'This member has no linked profile to attach an image to.';
      return;
    }

    if (!ALLOWED_PROFILE_IMAGE_TYPES.has(file.type)) {
      imageError = 'Please select a valid image (JPEG, PNG, or WebP).';
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      imageError = 'Image is too large. Maximum size is 10MB.';
      return;
    }

    imageBusy = true;
    try {
      await detail.uploadProfileImage(slug, file);
      imageMessage = 'Profile image updated.';
    } catch (error) {
      console.error('Error uploading profile image:', error);
      imageError = 'Failed to upload profile image. Please try again.';
    } finally {
      imageBusy = false;
    }
  }

  function onRemoveImage() {
    imageError = '';
    imageMessage = '';

    const slug = member?.slug;
    if (!slug) {
      imageError = 'This member has no linked profile to remove an image from.';
      return;
    }

    slugPendingImageRemoval = slug;
  }

  async function onConfirmRemoveImage() {
    const slug = slugPendingImageRemoval;
    slugPendingImageRemoval = undefined;
    if (!slug) return;

    imageBusy = true;
    try {
      await detail.deleteProfileImage(slug);
      imageMessage = 'Profile image removed.';
    } catch (error) {
      console.error('Error removing profile image:', error);
      imageError = 'Failed to remove profile image. Please try again.';
    } finally {
      imageBusy = false;
    }
  }
</script>

<div class="member-profile-edit">
  <nav class="page-nav">
    <a href={resolve('/(app)/members/[uid]/profile', { uid })}>Back to Preview</a>
  </nav>

  <h1>Edit Profile</h1>

  {#if detail.member.loading}
    <p>Loading member details...</p>
  {:else if detail.errorMessage}
    <AlertBanner variant="error">{detail.errorMessage}</AlertBanner>
  {:else if !member?.slug}
    <AlertBanner variant="warning">This member does not have a linked profile.</AlertBanner>
  {:else if detail.profileLoading && !profile}
    <p>Loading profile...</p>
  {:else if detail.profileErrorMessage}
    <AlertBanner variant="error">{detail.profileErrorMessage}</AlertBanner>
  {:else if profile}
    <form class="profile-form" novalidate {onsubmit} oninput={() => (dirty = true)}>
      {#if successMessage}
        <AlertBanner variant="success">{successMessage}</AlertBanner>
      {/if}

      {#if errorMessage}
        <AlertBanner variant="error">{errorMessage}</AlertBanner>
      {/if}

      <div class="form-group">
        <label for="title" class="form__label">Name *</label>
        <input
          id="title"
          type="text"
          placeholder="Enter full name"
          class="form__input"
          class:error={showError('title')}
          bind:value={form.title}
          onblur={() => touch('title')}
        />
        {#if showError('title')}
          <div class="form__error-message">
            <span>{showError('title')}</span>
          </div>
        {/if}
      </div>

      <div class="form-group">
        <label for="pronouns" class="form__label">Pronouns (optional)</label>
        <input
          id="pronouns"
          type="text"
          placeholder="e.g., she/her, he/him, they/them"
          class="form__input"
          bind:value={form.pronouns}
          onblur={() => touch('pronouns')}
        />
      </div>

      <div class="form-group">
        <label for="credentials" class="form__label">Credentials</label>
        <input
          id="credentials"
          type="text"
          placeholder="e.g., CD(DONA), CLC, IBCLC"
          class="form__input"
          bind:value={form.credentials}
          onblur={() => touch('credentials')}
        />
      </div>

      <div class="form-group">
        <div class="form__label" role="group" aria-labelledby="services-label">
          <span id="services-label">Professional Category *</span>
        </div>
        <p class="form__help-text">Select all that apply</p>
        <div class="tags-container">
          {#each PROFILE_TAGS as tag (tag)}
            <label class="checkbox-label">
              <input
                type="checkbox"
                class="checkbox-input"
                value={tag}
                bind:group={form.tags}
                onblur={() => touch('tags')}
              />
              <span class="checkbox-text">{tag}</span>
            </label>
          {/each}
        </div>
      </div>

      <div class="form-group">
        <label for="bio" class="form__label">Bio *</label>
        <textarea
          id="bio"
          placeholder="Tell us about this member's experience and approach..."
          class="form__textarea"
          rows="10"
          class:error={showError('bio')}
          bind:value={form.bio}
          onblur={() => touch('bio')}></textarea>
        {#if showError('bio')}
          <div class="form__error-message">
            <span>{showError('bio')}</span>
          </div>
        {/if}
      </div>

      <fieldset class="form-fieldset">
        <legend class="form__legend">Contact Information</legend>

        <div class="form-group">
          <label for="businessName" class="form__label">Business Name</label>
          <input
            id="businessName"
            type="text"
            placeholder="Business name"
            class="form__input"
            bind:value={form.businessName}
            onblur={() => touch('businessName')}
          />
        </div>

        <div class="form-group">
          <label for="phone" class="form__label">Phone</label>
          <input
            id="phone"
            type="tel"
            placeholder="585-123-4567"
            class="form__input"
            bind:value={form.phone}
            onblur={() => touch('phone')}
          />
        </div>

        <div class="form-group">
          <label for="email" class="form__label">Email</label>
          <input
            id="email"
            type="email"
            placeholder="doula@example.com"
            class="form__input"
            class:error={showError('email')}
            bind:value={form.email}
            onblur={() => touch('email')}
          />
          {#if showError('email')}
            <div class="form__error-message">
              <span>{showError('email')}</span>
            </div>
          {/if}
        </div>

        <div class="form-group">
          <label for="website" class="form__label">Website</label>
          <input
            id="website"
            type="text"
            placeholder="yourwebsite.com or https://yourwebsite.com"
            class="form__input"
            bind:value={form.website}
            onblur={() => touch('website')}
          />
          <p class="form__help-text">You can include https:// or just enter the domain</p>
        </div>
      </fieldset>

      <fieldset class="form-fieldset">
        <legend class="form__legend">Profile Image</legend>

        {#if imageError}
          <AlertBanner variant="error">{imageError}</AlertBanner>
        {/if}

        {#if imageMessage}
          <AlertBanner variant="success">{imageMessage}</AlertBanner>
        {/if}

        <div class="profile-image">
          {#if detail.profileImageUrl}
            <img
              src={detail.profileImageUrl}
              alt={`Profile image of ${profile.title}`}
              class="profile-image__preview"
            />
          {/if}

          <!-- Not part of the profile form: image changes save immediately. -->
          <input
            type="file"
            id="admin-image-upload"
            accept="image/jpeg,image/png,image/webp"
            class="visually-hidden"
            oninput={(event) => event.stopPropagation()}
            onchange={onImageSelected}
          />

          <div class="profile-image__actions">
            <label for="admin-image-upload" class="button button--secondary">
              {#if imageBusy}
                Working...
              {:else}
                Change Photo
              {/if}
            </label>
            <button
              type="button"
              class="button button--danger"
              disabled={imageBusy}
              onclick={onRemoveImage}
            >
              Remove Photo
            </button>
          </div>

          <p class="form__help-text">
            Image changes save immediately — they do not wait for Save Profile.
          </p>
        </div>
      </fieldset>

      <div class="form-actions">
        <button type="button" class="button button--secondary" onclick={cancel}>Cancel</button>
        <button type="submit" class="button button--primary" disabled={loading || invalid}>
          {#if loading}
            <span>Saving...</span>
          {:else}
            <span>Save Profile</span>
          {/if}
        </button>
      </div>
    </form>
  {/if}
</div>

<ConfirmDialog
  open={slugPendingImageRemoval !== undefined}
  title="Remove Profile Photo?"
  message="This removes the member's profile photo. This cannot be undone."
  confirmButtonText="Remove Photo"
  confirmButtonVariant="danger"
  disabled={imageBusy}
  onconfirm={onConfirmRemoveImage}
  oncancel={() => (slugPendingImageRemoval = undefined)}
/>

<style lang="scss">
  @use 'sass:meta';

  // Shared with the members portal; edit portal-styles/_profile-form.scss.
  // Loaded under :global because the partial also styles markup this page does not render.
  .member-profile-edit :global {
    @include meta.load-css('portal-styles/profile-form');
  }

  .member-profile-edit {
    display: grid;
    gap: var(--space-m);
    container: profileform / inline-size;
    max-width: 44rem;
    margin-inline: auto;
    padding-block-start: var(--space-s);
  }

  .page-nav {
    display: flex;
    gap: var(--space-s);
    flex-wrap: wrap;

    a {
      font-size: var(--step--1);
      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
      text-underline-offset: 0.18em;
    }
  }

  h1 {
    margin-block: 0;
  }

  .profile-image {
    display: grid;
    justify-items: start;
    gap: var(--space-s);
  }

  .profile-image__preview {
    width: 200px;
    height: 200px;
    border-radius: var(--border-radius-md);
    object-fit: cover;
    background: var(--color-sand);
  }

  .profile-image__actions {
    display: flex;
    gap: var(--space-s);
    flex-wrap: wrap;
  }

  // Keeps the file input reachable by its label without showing the native control
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
</style>
