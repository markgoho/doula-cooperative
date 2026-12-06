<script lang="ts">
  // Firebase Auth's emailed action links land here (/auth-actions?mode=…&oobCode=…):
  // email verification, email change, password reset and email recovery.
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { membershipApi } from '../api/membership-api';
  import type { Request } from '../api/request';
  import type { Session } from '../session/session';

  type ProcessingState = 'init' | 'verifying' | 'needsPassword' | 'success' | 'error';

  let {
    session,
    request,
    mode,
    oobCode,
    continueUrl = '',
    onNavigate,
    onLeave = (url) => globalThis.location.assign(url),
  }: {
    session: Session;
    request: Request;
    /** The `mode` query param: verifyAndChangeEmail, verifyEmail, resetPassword or recoverEmail. */
    mode: string | null;
    /** The `oobCode` query param; nothing happens without one. */
    oobCode: string | null;
    /** The `continueUrl` query param; after an email recovery the browser goes there. */
    continueUrl?: string | null;
    /** Navigates to an in-app path (the page passes goto). */
    onNavigate: (url: string) => Promise<void>;
    /** Leaves the app for continueUrl. */
    onLeave?: (url: string) => void;
  } = $props();

  let processingState = $state<ProcessingState>('init');
  let statusMessage = $state('');
  let emailForAction = $state('');

  let password = $state('');
  let confirmPassword = $state('');
  let touched = $state({ password: false, confirmPassword: false });
  const passwordInvalid = $derived(password.length < 6);
  const confirmPasswordInvalid = $derived(!confirmPassword);

  const membershipPath = resolve('/(app)/membership');
  const signInPath = resolve('/(auth)/sign-in');

  const handlers: Record<string, (code: string) => Promise<void>> = {
    verifyAndChangeEmail: (code) => handleVerifyEmail(code, true),
    verifyEmail: (code) => handleVerifyEmail(code),
    resetPassword: prepareResetPassword,
    recoverEmail: handleRecoverEmail,
  };

  $effect(() => {
    const currentMode = mode;
    const code = oobCode;
    if (!code || untrack(() => processingState) !== 'init') return;
    void handleAction(currentMode, code);
  });

  async function handleAction(currentMode: string | null, code: string): Promise<void> {
    processingState = 'verifying';
    statusMessage = '';

    try {
      const handler = currentMode && Object.hasOwn(handlers, currentMode) && handlers[currentMode];
      if (!handler) {
        processingState = 'error';
        statusMessage = 'Invalid or unsupported action.';
        return;
      }
      await handler(code);
    } catch (error) {
      processingState = 'error';
      statusMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    }
  }

  async function handleVerifyEmail(code: string, shouldSyncMemberEmail = false): Promise<void> {
    await session.applyActionCode(code);
    await session.reloadUser();

    // After an email change, sign-in syncs the new email onto the Member document.
    await onNavigate(
      shouldSyncMemberEmail ? `${signInPath}?message=email-changed` : membershipPath,
    );
    processingState = 'success';
  }

  async function prepareResetPassword(code: string): Promise<void> {
    emailForAction = await session.verifyPasswordResetCode(code);
    processingState = 'needsPassword';
  }

  async function submitNewPassword(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (processingState !== 'needsPassword') return;
    if (passwordInvalid || confirmPasswordInvalid) {
      touched = { password: true, confirmPassword: true };
      return;
    }

    if (password !== confirmPassword) {
      statusMessage = 'Passwords do not match.';
      return;
    }

    const code = oobCode;
    if (!code) {
      processingState = 'error';
      statusMessage = 'Missing code for password reset.';
      return;
    }

    processingState = 'verifying';
    try {
      await session.confirmPasswordReset(code, password);

      const email = emailForAction;
      const isSignedIn = await attemptAutoSignIn(email, password);

      if (isSignedIn) {
        processingState = 'success';
        statusMessage =
          'Password has been reset successfully. Welcome to your membership dashboard!';
        await onNavigate(membershipPath);
        return;
      }

      // Fallback: redirect to sign-in with the email in the query.
      processingState = 'success';
      statusMessage = 'Password has been reset successfully. You can now sign in.';
      const search = email === '' ? '' : `?${new URLSearchParams({ email }).toString()}`;
      await onNavigate(`${signInPath}${search}`);
    } catch (error) {
      processingState = 'error';
      statusMessage = error instanceof Error ? error.message : 'Failed to reset password.';
    }
  }

  /**
   * Signs in with the new password after a reset, then marks the email verified
   * (best-effort: on failure the member can still verify the usual way).
   * Resolves to whether sign-in succeeded.
   */
  async function attemptAutoSignIn(email: string, newPassword: string): Promise<boolean> {
    if (email === '') return false;

    let uid: string;
    try {
      ({ uid } = await session.signIn(email, newPassword));
    } catch (signInError: unknown) {
      console.error('Auto-sign-in after password reset failed:', {
        email,
        error: signInError instanceof Error ? signInError.message : String(signInError),
      });
      return false;
    }

    try {
      await membershipApi(request, uid).verifyEmail();
    } catch (verifyError: unknown) {
      console.error('Email verification failed after password reset:', {
        error: verifyError instanceof Error ? verifyError.message : String(verifyError),
      });
    }

    return true;
  }

  async function handleRecoverEmail(code: string): Promise<void> {
    // Get the restored email first, then apply the action.
    const restoredEmail = await session.checkActionCodeEmail(code);
    if (restoredEmail) emailForAction = restoredEmail;
    await session.applyActionCode(code);

    if (restoredEmail) {
      // Best-effort password reset recommendation, intentionally not awaited.
      session.sendPasswordResetEmail(restoredEmail).catch((resetError: unknown) => {
        console.error('Failed to send post-recovery password reset email:', {
          email: restoredEmail,
          error: resetError instanceof Error ? resetError.message : String(resetError),
        });
      });
    }

    processingState = 'success';
    statusMessage = 'Your email has been restored. Please check your inbox to secure your account.';

    if (continueUrl) {
      onLeave(continueUrl);
      return;
    }
    await onNavigate(signInPath);
  }
</script>

<div class="auth-actions">
  {#if processingState === 'verifying'}
    <h1>Processing...</h1>
    <p>Please wait while we complete your request.</p>
  {/if}

  {#if processingState === 'needsPassword'}
    <h1>Reset your password</h1>
    <p>
      {#if emailForAction}
        Setting a new password for <strong>{emailForAction}</strong>.
      {:else}
        Enter your new password below.
      {/if}
    </p>
    <form class="form" novalidate onsubmit={(event) => void submitNewPassword(event)}>
      <div class="form-group">
        <label for="password" class="form__label">New password</label>
        <input
          id="password"
          type="password"
          class="form__input"
          bind:value={password}
          onblur={() => (touched.password = true)}
        />
        {#if touched.password && passwordInvalid}
          <div class="form__error-message">Password must be at least 6 characters.</div>
        {/if}
      </div>
      <div class="form-group">
        <label for="confirmPassword" class="form__label">Confirm new password</label>
        <input
          id="confirmPassword"
          type="password"
          class="form__input"
          bind:value={confirmPassword}
          onblur={() => (touched.confirmPassword = true)}
        />
        {#if touched.confirmPassword && confirmPasswordInvalid}
          <div class="form__error-message">Please confirm your password.</div>
        {/if}
      </div>

      {#if statusMessage}
        <p class="status">{statusMessage}</p>
      {/if}

      <button class="button" type="submit">Set new password</button>
    </form>
  {/if}

  {#if processingState === 'success'}
    <h1>Success</h1>
    <p>{statusMessage || 'Action completed successfully.'}</p>
    <a href={signInPath} class="button">Continue to sign in</a>
  {/if}

  {#if processingState === 'error'}
    <h1>There was a problem</h1>
    <p class="error">{statusMessage}</p>
  {/if}
</div>

<style lang="scss">
  // Port of members/src/app/auth-actions/auth-actions.scss (which targets Angular's :host).
  .auth-actions {
    display: block;
    max-width: 28rem;
    margin-inline: auto;
  }

  h1 + p {
    margin-block: 0 var(--space-m);
  }

  .status {
    margin: var(--space-xs) 0;
  }

  .error {
    padding: var(--space-xs) var(--space-s);
    border-radius: var(--border-radius-md);
    background: var(--color-error-soft);
    color: var(--color-error);
  }
</style>
