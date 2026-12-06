<script lang="ts">
  import { untrack } from 'svelte';
  import AlertBanner from '../components/AlertBanner.svelte';
  import type { WizardState } from './wizard-state.svelte';
  import type { WizardStep } from './wizard-types';

  let { wizard, goToStep }: { wizard: WizardState; goToStep: (step: WizardStep) => void } =
    $props();

  let bio = $state(untrack(() => wizard.bio));
  let touched = $state(false);
  let errorMessage = $state('');

  // Angular's Validators.required: only an empty value fails.
  const invalid = $derived(bio === '');

  function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (invalid) {
      touched = true;
      errorMessage = 'Please fill in your bio.';
      return;
    }

    wizard.bio = bio.trim();
    wizard.completeStep('bio');
    goToStep('contact');
  }

  function onBack() {
    // Save current bio even when going back
    wizard.bio = bio.trim();
    goToStep('tags');
  }
</script>

<div class="wizard-step">
  <h2>About You</h2>
  <p class="step-description">
    Write a bio that tells families about your experience and approach to doula work.
  </p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  <form class="profile-form" novalidate {onsubmit}>
    <div class="form-group">
      <label for="bio" class="form__label">Bio *</label>
      <textarea
        id="bio"
        placeholder="Tell us about yourself, your experience, and your approach to doula work..."
        class="form__textarea"
        rows="12"
        class:error={invalid && touched}
        bind:value={bio}
        onblur={() => (touched = true)}></textarea>
      {#if invalid && touched}
        <div class="form__error-message">
          <span>Bio is required</span>
        </div>
      {/if}
    </div>

    <div class="form-actions">
      <button type="button" class="button button--secondary" onclick={onBack}>Back</button>
      <button type="submit" class="button button--primary" disabled={invalid}>Next</button>
    </div>
  </form>
</div>

<style lang="scss">
  @use 'sass:meta';

  // Shared with the admin portal; edit portal-styles/_profile-form.scss.
  .wizard-step :global {
    @include meta.load-css('portal-styles/profile-form');
  }

  .wizard-step {
    display: block;
  }

  .step-description {
    color: var(--color-ink-soft);
    margin-block-end: var(--space-m);
  }
</style>
