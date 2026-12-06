<script lang="ts">
  import { resolve } from '$app/paths';
  import { membershipApi } from '../api/membership-api';
  import type { Request } from '../api/request';
  import type { MemberStore } from '../members/member-store.svelte';
  import type { Session } from '../session/session';
  import { isValidEmail } from '../validation/is-valid-email';
  import { safeReturnUrl } from './safe-return-url';

  let {
    session,
    request,
    member,
    message,
    returnUrl,
    onNavigate,
  }: {
    session: Session;
    request: Request;
    /** Reloaded after the email-changed sync updates the Member document. */
    member: MemberStore;
    /** The `?message=` query param: `signup-disabled` or `email-changed`. */
    message?: string | null;
    /** Page requested before sign-in, from the `returnUrl` query param. */
    returnUrl?: string | null;
    /** Navigates to a same-origin path (the page passes goto). */
    onNavigate: (url: string) => Promise<void>;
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

      if (message === 'email-changed') {
        await membershipApi(request, user.uid).syncAuthEmailToMember();
        member.reload();
      }

      await onNavigate(safeReturnUrl(returnUrl ?? undefined));
    } catch (error) {
      if (error instanceof Error) errorMessage = error.message;
    } finally {
      isLoading = false;
    }
  }
</script>

<div class="sign-in">
  <h1>Welcome Back</h1>
  <p class="subtitle">Sign in to your Doula Cooperative account</p>

  {#if message === 'signup-disabled'}
    <div class="form__info-message">
      New to the Doula Cooperative? Visit
      <a
        href="https://www.doulacooperative.com/join-the-doula-cooperative/"
        target="_blank"
        rel="noopener noreferrer"
      >
        doulacooperative.com/join-the-doula-cooperative
      </a>
      to sign up for a membership.
    </div>
  {/if}

  {#if message === 'email-changed'}
    <div class="form__info-message">
      Your email was updated. Please sign in again with your new email.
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
        placeholder="Enter your email"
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

  .form__info-message {
    margin-block-end: var(--space-s);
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
