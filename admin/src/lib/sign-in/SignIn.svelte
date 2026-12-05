<script lang="ts">
  import { resolve } from '$app/paths';
  import type { Session } from '../session/session';
  import { isValidEmail } from '../validation/is-valid-email';

  let {
    session,
    message,
    onSignedIn,
  }: {
    session: Session;
    /** The `?message=` query param; `unauthorized` explains a guard redirect. */
    message?: string | null;
    onSignedIn: () => void;
  } = $props();

  let email = $state('');
  let password = $state('');
  let touched = $state({ email: false, password: false });
  let isLoading = $state(false);
  let errorMessage = $state('');

  const emailError = $derived.by(() => {
    if (!email) return 'Email is required';
    if (!isValidEmail(email)) return 'Please enter a valid email address';
    return '';
  });
  const passwordError = $derived(password ? '' : 'Password is required');
  const isValid = $derived(!emailError && !passwordError);

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!isValid) {
      touched = { email: true, password: true };
      return;
    }

    isLoading = true;
    errorMessage = '';
    try {
      const user = await session.signIn(email, password);
      if (!user.isAdmin) {
        await session.signOut();
        errorMessage = 'Access denied. This portal is for cooperative administrators only.';
        return;
      }
      onSignedIn();
    } catch (error) {
      if (error instanceof Error) errorMessage = error.message;
    } finally {
      isLoading = false;
    }
  }
</script>

<div class="sign-in">
  <h1>Admin Portal</h1>
  <p class="subtitle">Sign in to your Doula Cooperative Administrator account</p>

  {#if message === 'unauthorized'}
    <div class="form__error-message">
      Access denied. You must be signed in with an administrator account to view that page.
    </div>
  {/if}

  {#if errorMessage}
    <div class="form__error-message">{errorMessage}</div>
  {/if}

  <form class="form" novalidate {onsubmit}>
    <div class="form-group">
      <label for="email" class="form__label">Email Address</label>
      <input
        id="email"
        type="email"
        placeholder="admin@doulacooperative.com"
        class="form__input"
        class:error={emailError && touched.email}
        bind:value={email}
        onblur={() => (touched.email = true)}
      />
      {#if emailError && touched.email}
        <div class="form__error-message">{emailError}</div>
      {/if}
    </div>

    <div class="form-group">
      <label for="password" class="form__label">Password</label>
      <input
        id="password"
        type="password"
        placeholder="Enter your password"
        class="form__input"
        class:error={passwordError && touched.password}
        bind:value={password}
        onblur={() => (touched.password = true)}
      />
      {#if passwordError && touched.password}
        <div class="form__error-message">{passwordError}</div>
      {/if}
    </div>

    <div class="full-width">
      <button type="submit" class="button" disabled={isLoading || !isValid}>
        {isLoading ? 'Signing In...' : 'Sign In'}
      </button>
      <a href={resolve('/(auth)/forgot-password')}>Forgot your password?</a>
    </div>
  </form>
</div>

<style lang="scss">
  // Port of portal-styles/_sign-in.scss (which targets Angular's :host).
  .sign-in {
    display: block;
    max-width: 28rem;
    margin-inline: auto;

    > .form__error-message {
      margin-block-end: var(--space-s);
    }
  }

  .subtitle {
    margin-block: 0 var(--space-m);
    color: var(--color-ink-soft);
  }

  .full-width {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-xs);

    a {
      font-size: var(--step--1);
      color: var(--color-primary-strong);
      text-underline-offset: 0.18em;
    }
  }
</style>
