<script lang="ts">
  import { resolve } from '$app/paths';
  import AlertBanner from '../components/AlertBanner.svelte';
  import type { Session } from '../session/session';
  import { isValidEmail } from '../validation/is-valid-email';

  let { session }: { session: Session } = $props();

  let email = $state('');
  let touched = $state(false);
  let isLoading = $state(false);
  let errorMessage = $state('');
  let successMessage = $state('');

  const emailError = $derived.by(() => {
    if (!email) return 'Email is required';
    if (!isValidEmail(email)) return 'Please enter a valid email address';
    return '';
  });

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (emailError) {
      touched = true;
      return;
    }

    isLoading = true;
    errorMessage = '';
    successMessage = '';
    try {
      const newEmail = email;
      await session.verifyBeforeUpdateEmail(newEmail);
      successMessage = `We've sent a verification link to ${newEmail}. Click it to complete the change. You'll also get a notice at your current email.`;
      email = '';
      touched = false;
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : 'Something went wrong while sending the verification email. Please try again.';
    } finally {
      isLoading = false;
    }
  }
</script>

<div class="change-email">
  <h1>Change Email Address</h1>
  <p class="subtitle">
    Enter your new email address and we'll send you a link to confirm the change
  </p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  {#if successMessage}
    <AlertBanner variant="success">{successMessage}</AlertBanner>
  {/if}

  <form class="form" novalidate {onsubmit}>
    <div class="form-group">
      <label for="email" class="form__label">New Email Address</label>
      <input
        id="email"
        type="email"
        placeholder="Enter your new email"
        class="form__input"
        class:error={emailError && touched}
        bind:value={email}
        onblur={() => (touched = true)}
      />
      {#if emailError && touched}
        <div class="form__error-message">{emailError}</div>
      {/if}
    </div>

    <div class="full-width">
      <button type="submit" class="button" disabled={isLoading || !!emailError}>
        {isLoading ? 'Sending...' : 'Send Verification Link'}
      </button>
    </div>
  </form>

  <div class="sign-in-link">
    <p>
      Changed your mind?
      <a href={resolve('/(app)/membership')}>Back to Membership</a>
    </p>
  </div>
</div>

<style lang="scss">
  // Port of members/src/app/change-email/change-email.scss (which targets Angular's :host).
  .change-email {
    display: block;
    max-width: 28rem;
    margin-inline: auto;
  }

  .subtitle {
    margin-block: 0 var(--space-m);
    color: var(--color-ink-soft);
  }
</style>
