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
      await session.sendPasswordResetEmail(email);
      successMessage =
        'Password reset email sent! Please check your inbox and follow the instructions to reset your password.';
      email = '';
      touched = false;
    } catch (error) {
      if (error instanceof Error) errorMessage = error.message;
    } finally {
      isLoading = false;
    }
  }
</script>

<div class="forgot-password">
  <h1>Reset Password</h1>
  <p class="subtitle">Enter your email address and we'll send you a link to reset your password</p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  {#if successMessage}
    <AlertBanner variant="success">{successMessage}</AlertBanner>
  {/if}

  <form class="form" novalidate {onsubmit}>
    <div class="form-group">
      <label for="email" class="form__label">Email Address</label>
      <input
        id="email"
        type="email"
        placeholder="Enter your email"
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
        {isLoading ? 'Sending...' : 'Send Reset Link'}
      </button>
    </div>
  </form>

  <div class="sign-in-link">
    <p>
      Remember your password?
      <a href={resolve('/(auth)/sign-in')}>Sign In</a>
    </p>
  </div>
</div>

<style lang="scss">
  // Port of portal-styles/_forgot-password.scss (which targets Angular's :host).
  .forgot-password {
    display: block;
    max-width: 28rem;
    margin-inline: auto;
  }

  .subtitle {
    margin-block: 0 var(--space-m);
    color: var(--color-ink-soft);
  }
</style>
