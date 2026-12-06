<script lang="ts">
  import { untrack } from 'svelte';
  import { isValidEmail } from '../validation/is-valid-email';
  import type { WizardState } from './wizard-state.svelte';
  import type { ContactInfo, WizardStep } from './wizard-types';

  let { wizard, goToStep }: { wizard: WizardState; goToStep: (step: WizardStep) => void } =
    $props();

  let contact = $state<ContactInfo>(untrack(() => ({ ...wizard.contactInfo })));
  let emailTouched = $state(false);

  // Angular's Validators.email: an empty email is fine.
  const invalid = $derived(contact.email !== '' && !isValidEmail(contact.email));

  function saveContactInfo() {
    wizard.contactInfo = {
      businessName: contact.businessName.trim(),
      phone: contact.phone.trim(),
      email: contact.email.trim(),
      website: contact.website.trim(),
    };
  }

  function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (invalid) {
      emailTouched = true;
      return;
    }

    saveContactInfo();
    wizard.completeStep('contact');
    goToStep('image');
  }

  function onBack() {
    saveContactInfo();
    goToStep('bio');
  }
</script>

<div class="wizard-step">
  <h2>Contact Information</h2>
  <p class="step-description">How can families reach you? All fields are optional.</p>

  <form class="profile-form" novalidate {onsubmit}>
    <fieldset class="form-fieldset">
      <legend class="form__legend">Contact Details</legend>

      <div class="form-group">
        <label for="businessName" class="form__label">Business Name</label>
        <input
          id="businessName"
          type="text"
          placeholder="Your business name"
          class="form__input"
          bind:value={contact.businessName}
        />
      </div>

      <div class="form-group">
        <label for="phone" class="form__label">Phone</label>
        <input
          id="phone"
          type="tel"
          placeholder="585-123-4567"
          class="form__input"
          bind:value={contact.phone}
        />
      </div>

      <div class="form-group">
        <label for="email" class="form__label">Email</label>
        <input
          id="email"
          type="email"
          placeholder="your@email.com"
          class="form__input"
          class:error={invalid && emailTouched}
          bind:value={contact.email}
          onblur={() => (emailTouched = true)}
        />
        {#if invalid && emailTouched}
          <div class="form__error-message">
            <span>Please enter a valid email address</span>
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
          bind:value={contact.website}
        />
        <p class="form__help-text">You can include https:// or just enter the domain</p>
      </div>
    </fieldset>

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
