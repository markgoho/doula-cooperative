<script lang="ts">
  // Shown to a signed-in user whose email isn't verified yet.
  // Styles: portal-styles/_app-shell.scss, loaded globally from app.scss.
  import type { Session, SignedInUser } from '../session/session';

  let {
    user,
    session,
  }: {
    /** The signed-in user, or null/undefined; the banner shows only when unverified. */
    user: SignedInUser | null | undefined;
    session: Session;
  } = $props();

  async function resend() {
    try {
      await session.resendEmailVerification();
      console.log('Verification email resent successfully.');
    } catch (error) {
      console.error('Failed to resend verification email:', error);
    }
  }
</script>

{#if user && !user.emailVerified}
  <div class="verification-banner">
    <p>
      Your email address is not verified. Please check your inbox for a verification link to access
      all features.
    </p>
    <button class="button" onclick={() => void resend()}>Resend Verification Email</button>
  </div>
{/if}
