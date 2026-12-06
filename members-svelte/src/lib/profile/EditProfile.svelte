<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import type { Request } from '../api/request';
  import AlertBanner from '../components/AlertBanner.svelte';
  import { PROFILE_TAGS } from '../constants/profile-tags';
  import type { MemberStore } from '../members/member-store.svelte';
  import { extractProfileData } from './extract-profile-data';
  import { profileFormFromProfile } from './profile-form-from-profile';
  import type { ProfileFormField, ProfileFormValues } from './profile-form-values';
  import { createProfileState } from './profile-state.svelte';
  import { validateProfileForm } from './validate-profile-form';

  let {
    member,
    request,
    fetchFn = fetch,
  }: {
    member: MemberStore;
    request: Request;
    /** Raw fetch for the ImageKit image check (never `request`). */
    fetchFn?: typeof fetch;
  } = $props();

  const profileState = createProfileState({
    get member() {
      return member;
    },
    get request() {
      return request;
    },
    get fetchFn() {
      return fetchFn;
    },
  });

  const user = $derived(member.value);
  const profile = $derived(profileState.value);
  const isMembershipInactive = $derived(user !== undefined && !user.membershipActive);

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
  /** The member has edited the form since it was last saved (Angular's `dirty`). */
  let dirty = $state(false);
  let touched = $state<Partial<Record<ProfileFormField, boolean>>>({});

  const errors = $derived(validateProfileForm(form));
  const invalid = $derived(Object.keys(errors).length > 0);

  let loading = $state(false);
  let errorMessage = $state('');
  let successMessage = $state('');
  let infoMessage = $state('');

  // Fill the form from the loaded profile unless the member has unsaved edits.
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
    infoMessage = '';

    try {
      const saved = await profileState.updateProfile(extractProfileData(form));
      successMessage = 'Profile updated successfully!';
      dirty = false;
      // Show the server's copy (Angular's refill once the form was pristine again).
      if (saved) form = profileFormFromProfile(saved);
    } catch (error) {
      errorMessage =
        error instanceof Error ? error.message : 'Failed to update profile. Please try again.';
    } finally {
      loading = false;
    }
  }

  function onCancel() {
    if (!dirty) {
      infoMessage = 'No changes to discard.';
      return;
    }
    // Like Angular's patchValue: the values reset, the form stays dirty.
    if (profile) form = profileFormFromProfile(profile);
    errorMessage = '';
    successMessage = '';
    infoMessage = '';
  }
</script>

<div class="edit-profile">
  <h1>Edit Profile</h1>

  <nav class="profile-nav">
    <a href={resolve('/(app)/profile/preview')}>Preview Profile</a>
  </nav>

  {#if !user}
    <div class="loading-message">
      <p>Loading your profile...</p>
    </div>
  {:else if !user.slug}
    <div class="no-profile-message">
      <h2>Profile Setup Required</h2>
      <p>It looks like you don't have a doula profile set up yet.</p>
      <p>
        Please contact us to set up your profile, or visit the
        <a href={resolve('/(app)/membership')}>Membership page</a> for more information.
      </p>
      <p>Once your profile is created, you'll be able to edit it here.</p>
    </div>
  {:else if profile}
    {#if profile.draft === true && !isMembershipInactive}
      <AlertBanner variant="info">
        <strong>Profile in Draft Mode</strong> — Your profile is not yet visible on the public doula directory.
        An administrator will review and publish your profile.
      </AlertBanner>
    {/if}
    {#if isMembershipInactive}
      <AlertBanner variant="warning">
        <h2>Membership Inactive</h2>
        <p>
          Your membership is no longer active. Your profile is hidden from the public directory
          until your membership is reactivated.
        </p>
        <p>
          Visit the <a href={resolve('/(app)/membership')}>Membership page</a> to view your account details.
        </p>
      </AlertBanner>
    {/if}
    <form class="profile-form" novalidate {onsubmit} oninput={() => (dirty = true)}>
      {#if successMessage}
        <AlertBanner variant="success">
          <p>{successMessage}</p>
          <p class="message-note">
            You'll receive an email when your update is published to your public profile.
          </p>
        </AlertBanner>
      {/if}

      {#if errorMessage}
        <AlertBanner variant="error">{errorMessage}</AlertBanner>
      {/if}

      <div class="form-group">
        <label for="title" class="form__label">Name *</label>
        <input
          id="title"
          type="text"
          placeholder="Enter your full name"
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
          placeholder="Tell us about yourself, your experience, and your approach to doula work..."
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
            placeholder="Your business name"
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
            placeholder="your@email.com"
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

      <div class="form-group">
        <span class="form__label">Profile Image</span>
        {#if profileState.imageUrl}
          <img
            src={profileState.imageUrl}
            alt={profileState.hasCustomImage
              ? `Profile image of ${profile.title}`
              : 'Default profile placeholder'}
            class="profile-image-preview"
            class:default-image={!profileState.hasCustomImage}
          />
        {/if}
        {#if !profileState.hasCustomImage}
          <p class="form__help-text">
            No custom profile image set. A default placeholder is shown on your public profile.
          </p>
        {/if}
        <a href={resolve('/(app)/profile/image')} class="edit-image-link">Edit Profile Image</a>
      </div>

      <div class="form-actions">
        <button type="button" class="button button--secondary" onclick={onCancel}>Cancel</button>
        <button
          type="submit"
          class="button button--primary"
          disabled={loading || invalid || isMembershipInactive}
        >
          {#if loading}
            <span>Saving...</span>
          {:else}
            <span>Save Profile</span>
          {/if}
        </button>
      </div>
      {#if infoMessage}
        <p class="form__info-message">
          {infoMessage}
        </p>
      {/if}
    </form>
  {:else if profileState.loading}
    <div class="loading-message">
      <p>Loading your profile...</p>
    </div>
  {:else}
    <div class="no-profile-message">
      <h2>Profile Load Error</h2>
      <p>We encountered an issue loading your profile.</p>
      <button class="button button--primary" onclick={() => profileState.reload()}>Retry</button>
    </div>
  {/if}
</div>

<style lang="scss">
  @use 'sass:meta';

  // Shared with the admin portal; edit portal-styles/_profile-form.scss.
  // Loaded under :global because the partial also styles markup this page does not render.
  .edit-profile :global {
    @include meta.load-css('portal-styles/profile-form');
  }

  .edit-profile {
    display: block;
    container: profileform / inline-size;
    max-width: 44rem;
    margin-inline: auto;
  }

  .profile-nav {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
    margin-block-end: var(--space-m);
  }

  .profile-image-preview {
    width: 200px;
    height: 200px;
    border-radius: var(--border-radius-md);
    object-fit: cover;
    background: var(--color-sand);
    margin-block: var(--space-xs);
  }

  .edit-image-link {
    display: inline-block;
    margin-block-start: var(--space-xs);
  }
</style>
