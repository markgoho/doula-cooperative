<script lang="ts">
  // Shown to a signed-in user whose email isn't verified yet.
  // Styles: portal-styles/_app-shell.scss, loaded globally from app.scss.
  import type { Session } from '../session/session';

  let { session }: { session: Session } = $props();

  async function resend() {
    try {
      await session.resendEmailVerification();
      console.log('Verification email resent successfully.');
    } catch (error) {
      console.error('Failed to resend verification email:', error);
    }
  }
</script>

<div class="verification-banner">
  <p>
    Your email address is not verified. Please check your inbox for a verification link to access
    all features.
  </p>
  <button class="button" onclick={() => void resend()}>Resend Verification Email</button>
</div>
