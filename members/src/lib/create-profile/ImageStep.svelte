<script lang="ts">
  import type { Request } from '../api/request';
  import AlertBanner from '../components/AlertBanner.svelte';
  import type { MemberStore } from '../members/member-store.svelte';
  import { memberProfileApi } from '../profile/member-profile-api';
  import {
    ALLOWED_PROFILE_IMAGE_TYPES,
    MAX_PROFILE_IMAGE_SIZE,
  } from '../shared/profile-image-limits';
  import type { WizardState } from './wizard-state.svelte';
  import type { WizardStep } from './wizard-types';

  type ImageStepState = 'ready' | 'selecting' | 'uploading';

  let {
    member,
    request,
    wizard,
    goToStep,
  }: {
    member: MemberStore;
    request: Request;
    wizard: WizardState;
    goToStep: (step: WizardStep) => void;
  } = $props();

  let stepState = $state<ImageStepState>('ready');
  let selectedFile = $state<File | undefined>(undefined);
  let previewUrl = $state<string | undefined>(undefined);
  let errorMessage = $state<string | undefined>(undefined);
  let successMessage = $state<string | undefined>(undefined);

  // Release the preview's object URL when it changes or the step closes.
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
    stepState = 'selecting';
  }

  async function uploadSelectedFile() {
    const file = selectedFile;
    if (!file) return;

    stepState = 'uploading';
    errorMessage = undefined;

    try {
      await memberProfileApi(member, request).uploadImage(file);
      successMessage = 'Photo uploaded successfully!';
      cancelSelection();
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Upload failed. Please try again.';
      stepState = 'selecting';
    }
  }

  function cancelSelection() {
    selectedFile = undefined;
    previewUrl = undefined;
    stepState = 'ready';
  }

  function onNext() {
    wizard.completeStep('image');
    goToStep('preview');
  }
</script>

<div class="wizard-step">
  <h2>Profile Photo</h2>
  <p class="step-description">
    Add a photo to your profile. This is optional &mdash; you can always add one later.
  </p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  {#if successMessage}
    <AlertBanner variant="success">{successMessage}</AlertBanner>
  {/if}

  <div class="image-upload-area">
    {#if stepState === 'ready'}
      <div class="upload-prompt">
        <p class="upload-icon" aria-hidden="true">&#128247;</p>
        <p>Choose a professional headshot photo</p>
        <p class="upload-hint">JPEG, PNG, or WebP &mdash; max 10MB</p>
        <label class="button button--primary upload-button">
          Choose File
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onchange={onFileSelected}
            class="visually-hidden"
          />
        </label>
      </div>
    {:else if stepState === 'selecting'}
      <div class="preview-area">
        {#if previewUrl}
          <!-- svelte-ignore a11y_img_redundant_alt (Angular's alt text, kept) -->
          <img src={previewUrl} alt="Preview of selected photo" class="preview-image" />
        {/if}
        <div class="preview-actions">
          <button type="button" class="button button--secondary" onclick={cancelSelection}>
            Choose Different
          </button>
          <button type="button" class="button button--primary" onclick={uploadSelectedFile}>
            Upload Photo
          </button>
        </div>
      </div>
    {:else}
      <div class="uploading-message">
        <p>Uploading your photo...</p>
      </div>
    {/if}
  </div>

  <div class="form-actions">
    <button type="button" class="button button--secondary" onclick={() => goToStep('contact')}>
      Back
    </button>
    {#if successMessage}
      <button type="button" class="button button--primary" onclick={onNext}>Next</button>
    {:else}
      <button type="button" class="button button--tertiary" onclick={onNext}>Skip for now</button>
    {/if}
  </div>
</div>

<style lang="scss">
  .wizard-step {
    display: block;
  }

  .step-description {
    color: var(--color-ink-soft);
    margin-block-end: var(--space-m);
  }

  .image-upload-area {
    margin-block-end: var(--space-m);
  }

  .upload-prompt {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-xs);
    padding: var(--space-l) var(--space-m);
    background: var(--color-surface);
    border: 1px dashed var(--color-control-border);
    border-radius: var(--border-radius-md);
    text-align: center;
    color: var(--color-ink-soft);
  }

  .upload-icon {
    font-size: var(--step-4);
    line-height: 1;
    margin: 0;
  }

  .upload-hint {
    font-size: var(--step--1);
    margin: 0;
  }

  .upload-button {
    cursor: pointer;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border-width: 0;
  }

  .preview-area {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-m);
  }

  .preview-image {
    max-width: 300px;
    max-height: 300px;
    border-radius: var(--border-radius-md);
    background: var(--color-sand);
    object-fit: cover;
    aspect-ratio: 1 / 1;
  }

  .preview-actions {
    display: flex;
    gap: var(--space-s);
  }

  .uploading-message {
    text-align: center;
    padding: var(--space-xl);
    color: var(--color-ink-soft);
  }

  .form-actions {
    display: flex;
    gap: var(--space-xs);
    justify-content: flex-end;
    margin-block-start: var(--space-s);
  }

  // Stack full-width on narrow screens, matching the other wizard steps.
  @container profileform (max-width: 30rem) {
    .form-actions,
    .preview-actions {
      flex-direction: column;
      align-self: stretch;

      .button {
        width: 100%;
      }
    }
  }
</style>
