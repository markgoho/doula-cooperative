<script lang="ts">
  import { resolve } from '$app/paths';
  import type { Request } from '../api/request';
  import type { MemberStore } from '../members/member-store.svelte';
  import {
    ALLOWED_PROFILE_IMAGE_TYPES,
    MAX_PROFILE_IMAGE_SIZE,
  } from '../shared/profile-image-limits';
  import { createProfileState } from './profile-state.svelte';

  type EditorState = 'viewing' | 'selecting' | 'uploading' | 'deleting' | 'confirming-delete';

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

  const profile = $derived(profileState.value);
  const hasCustom = $derived(profileState.hasCustomImage);

  let editorState = $state<EditorState>('viewing');
  let selectedFile = $state<File | undefined>(undefined);
  let previewUrl = $state<string | undefined>(undefined);
  let errorMessage = $state<string | undefined>(undefined);
  let successMessage = $state<string | undefined>(undefined);

  // Release the preview's object URL when it changes or the page closes.
  $effect(() => {
    const url = previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  });

  function onFileSelected(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    // Reset input so same file can be selected again
    input.value = '';

    if (!file) return;

    if (!ALLOWED_PROFILE_IMAGE_TYPES.has(file.type)) {
      errorMessage = 'Please select a valid image (JPEG, PNG, or WebP).';
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      errorMessage = 'Image is too large. Maximum size is 10MB.';
      return;
    }

    errorMessage = undefined;
    selectedFile = file;
    previewUrl = URL.createObjectURL(file);
    editorState = 'selecting';
  }

  async function uploadSelectedFile() {
    const file = selectedFile;
    if (!file) return;

    editorState = 'uploading';
    errorMessage = undefined;

    try {
      await profileState.uploadImage(file);
      successMessage =
        'Profile image updated! Your public profile will reflect this change shortly.';
      cancelSelection();
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Upload failed. Please try again.';
      editorState = 'selecting';
    }
  }

  function cancelSelection() {
    selectedFile = undefined;
    previewUrl = undefined;
    editorState = 'viewing';
  }

  function startDelete() {
    editorState = 'confirming-delete';
    errorMessage = undefined;
    successMessage = undefined;
  }

  async function confirmDelete() {
    editorState = 'deleting';
    errorMessage = undefined;

    try {
      await profileState.deleteImage();
      successMessage = 'Profile image removed.';
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Delete failed. Please try again.';
    } finally {
      editorState = 'viewing';
    }
  }

  function clearMessages() {
    errorMessage = undefined;
    successMessage = undefined;
  }
</script>

<div class="edit-profile-image">
  <h1>Edit Profile Image</h1>

  {#if profileState.loading}
    <div class="loading-message">
      <p>Loading your profile...</p>
    </div>
  {:else if profile}
    {#if errorMessage}
      <div class="message message--error" role="alert">
        <p>{errorMessage}</p>
        <button type="button" class="message-dismiss" onclick={clearMessages} aria-label="Dismiss">
          ×
        </button>
      </div>
    {/if}

    {#if successMessage}
      <div class="message message--success" role="status">
        <p>{successMessage}</p>
        <button type="button" class="message-dismiss" onclick={clearMessages} aria-label="Dismiss">
          ×
        </button>
      </div>
    {/if}

    {#if editorState === 'selecting' && previewUrl}
      <div class="preview-state">
        <h2>Preview</h2>
        <div class="preview-image-container">
          <img src={previewUrl} alt="Preview" class="profile-image-preview" />
        </div>
        <div class="actions">
          <button type="button" class="button button--secondary" onclick={cancelSelection}>
            Cancel
          </button>
          <button type="button" class="button button--primary" onclick={uploadSelectedFile}>
            Upload Photo
          </button>
        </div>
      </div>
    {:else if editorState === 'uploading'}
      <div class="processing-state">
        <div class="spinner" aria-hidden="true"></div>
        <p>Uploading your photo...</p>
      </div>
    {:else if editorState === 'deleting'}
      <div class="processing-state">
        <div class="spinner" aria-hidden="true"></div>
        <p>Removing your photo...</p>
      </div>
    {:else if editorState === 'confirming-delete'}
      <div class="confirm-delete">
        <h2>Remove Profile Photo?</h2>
        <p>Are you sure you want to remove your profile photo? This cannot be undone.</p>
        <div class="actions">
          <button
            type="button"
            class="button button--secondary"
            onclick={() => (editorState = 'viewing')}
          >
            Cancel
          </button>
          <button type="button" class="button button--danger" onclick={confirmDelete}>
            Remove Photo
          </button>
        </div>
      </div>
    {:else}
      <div class:current-image={hasCustom} class:no-image={!hasCustom}>
        {#if hasCustom}
          <h2>Current Profile Image</h2>
        {/if}
        <img
          src={profileState.imageUrl}
          alt={hasCustom ? `Profile image of ${profile.title}` : 'Default profile placeholder'}
          class="profile-image-large"
          class:default-image={!hasCustom}
        />
        {#if !hasCustom}
          <p>No custom profile image set.</p>
          <p class="no-image-hint">
            A default placeholder is shown on your public profile. Add a photo to help clients
            recognize you.
          </p>
        {/if}
      </div>

      <input
        type="file"
        id="image-upload"
        accept="image/jpeg,image/png,image/webp"
        class="visually-hidden"
        onchange={onFileSelected}
      />

      <div class="actions">
        <label
          for="image-upload"
          class="button"
          class:button--secondary={hasCustom}
          class:button--primary={!hasCustom}
        >
          {#if hasCustom}
            Change Photo
          {:else}
            Add Photo
          {/if}
        </label>

        {#if hasCustom}
          <button type="button" class="button button--danger" onclick={startDelete}>
            Remove Photo
          </button>
        {/if}
      </div>

      <div class="back-link">
        <a href={resolve('/(app)/profile')}>← Back to Profile</a>
      </div>
    {/if}
  {:else}
    <div class="no-profile-message">
      <h2>Profile Setup Required</h2>
      <p>It looks like you don't have a doula profile set up yet.</p>
      <p>
        Please contact us to set up your profile, or visit the
        <a href={resolve('/(app)/membership')}>Membership page</a> for more information.
      </p>
      <p>Once your profile is created, you'll be able to edit it here.</p>
    </div>
  {/if}
</div>

<style lang="scss">
  .edit-profile-image {
    display: block;
    max-width: 40rem;
    margin-inline: auto;
  }

  .message {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-2xs);
    padding: var(--space-xs) var(--space-s);
    border-radius: var(--border-radius-md);
    margin-block-end: var(--space-m);

    p {
      margin: 0;
      flex: 1;
    }

    &--error {
      background-color: var(--color-error-soft);
      color: var(--color-error);
    }

    &--success {
      background-color: var(--color-success-soft);
      color: var(--color-success);
    }
  }

  .message-dismiss {
    display: grid;
    place-items: center;
    min-width: 2.75rem;
    min-height: 2.75rem;
    margin: -0.5rem -0.5rem -0.5rem 0;
    background: none;
    border: none;
    border-radius: 999px;
    color: inherit;
    font-size: 1.5rem;
    line-height: 1;
    cursor: pointer;

    &:hover {
      background: color-mix(in oklch, currentColor 12%, transparent);
    }
  }

  .current-image {
    margin-block-end: var(--space-m);

    h2 {
      margin-block-end: var(--space-xs);
    }
  }

  .profile-image-large {
    display: block;
    max-width: 24rem;
    width: 100%;
    height: auto;
    border-radius: var(--border-radius-md);
    background: var(--color-sand);
  }

  .no-image {
    padding: var(--space-l) var(--space-m);
    background-color: var(--color-surface);
    border: 1px dashed var(--color-control-border);
    border-radius: var(--border-radius-md);
    text-align: center;
    margin-block-end: var(--space-m);
  }

  .no-image .default-image {
    margin-block-end: var(--space-xs);
    margin-inline: auto;
    opacity: 0.7;
  }

  .no-image-hint {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
  }

  .processing-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--space-xl) var(--space-m);
    text-align: center;

    p {
      margin-block-start: var(--space-xs);
      color: var(--color-ink-soft);
    }
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 4px solid var(--color-line);
    border-top-color: var(--color-primary);
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation-duration: 4s;
    }
  }

  .confirm-delete {
    padding: var(--space-m);
    background-color: var(--color-error-soft);
    border-radius: var(--border-radius-md);
    max-width: 28rem;

    h2 {
      margin-block-start: 0;
      color: var(--color-error);
    }

    p {
      color: var(--color-ink);
      margin-block-end: var(--space-s);
    }
  }

  .actions {
    display: flex;
    gap: var(--space-xs);
    margin-block-start: var(--space-s);
    flex-wrap: wrap;
  }

  .back-link {
    margin-block-start: var(--space-m);

    a {
      color: var(--color-primary-strong);
      font-size: var(--step--1);
      font-weight: var(--font-weight-bold);
      text-decoration: none;

      &:hover {
        text-decoration: underline;
        text-underline-offset: 0.18em;
      }
    }
  }

  .no-profile-message {
    a {
      color: var(--color-primary-strong);
      text-underline-offset: 0.18em;
    }
  }

  .loading-message {
    color: var(--color-ink-soft);
  }
</style>
