<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import AlertBanner from '../components/AlertBanner.svelte';
  import { PROFILE_TAGS } from '../constants/profile-tags';
  import type { WizardState } from './wizard-state.svelte';
  import type { WizardStep } from './wizard-types';

  let { wizard, goToStep }: { wizard: WizardState; goToStep: (step: WizardStep) => void } =
    $props();

  // In the order the member picked them, seeded once from the wizard.
  const selectedTags = new SvelteSet<string>(untrack(() => wizard.selectedTags));
  let errorMessage = $state('');

  function toggleTag(tag: string) {
    if (selectedTags.has(tag)) {
      selectedTags.delete(tag);
    } else {
      selectedTags.add(tag);
    }
    errorMessage = '';
  }

  function onNext() {
    if (selectedTags.size === 0) {
      errorMessage = 'Please select at least one service or specialty.';
      return;
    }

    wizard.selectedTags = [...selectedTags];
    wizard.completeStep('tags');
    goToStep('bio');
  }

  function onBack() {
    // Save current selections even when going back
    wizard.selectedTags = [...selectedTags];
    goToStep('personal');
  }
</script>

<div class="wizard-step">
  <h2>Services &amp; Specialties</h2>
  <p class="step-description">
    Select all the services and specialties that describe your practice.
  </p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  <div role="group" aria-label="Professional categories">
    <div class="tags-container">
      {#each PROFILE_TAGS as tag (tag)}
        <label class="checkbox-label">
          <input
            type="checkbox"
            class="checkbox-input"
            checked={selectedTags.has(tag)}
            onchange={() => toggleTag(tag)}
          />
          <span class="checkbox-text">{tag}</span>
        </label>
      {/each}
    </div>
  </div>

  <div class="form-actions">
    <button type="button" class="button button--secondary" onclick={onBack}>Back</button>
    <button type="button" class="button button--primary" onclick={onNext}>Next</button>
  </div>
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
