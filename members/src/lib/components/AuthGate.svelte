<script lang="ts">
  // Route guard for a group of pages. `signed-in`: signed out → /sign-in with
  // the requested page as `returnUrl`, on arrival or on a later sign-out.
  // `signed-out` (sign-in pages): a user already signed in on arrival goes to
  // /membership. Signing in on these pages doesn't trigger it, so the page
  // (e.g. SignIn and its returnUrl) decides where to go next, as Angular's
  // requireUnauth did by running only on route activation.
  import type { Snippet } from 'svelte';
  import type { SignedInUser } from '../session/session';
  import type { GateRedirect } from './gate-redirect';

  let {
    user,
    require,
    requestedUrl,
    onRedirect,
    children,
  }: {
    /** undefined until the session reports in. */
    user: SignedInUser | null | undefined;
    require: 'signed-in' | 'signed-out';
    /** The current path and query, kept as returnUrl when bouncing to sign-in. */
    requestedUrl: string;
    /** Navigates away (the layout passes goto). */
    onRedirect: (target: GateRedirect) => void;
    children: Snippet;
  } = $props();

  // Whether someone was signed in when the session first reported in; set once.
  let signedInOnArrival = $state<boolean | undefined>(undefined);
  $effect.pre(() => {
    if (signedInOnArrival === undefined && user !== undefined) signedInOnArrival = user !== null;
  });

  const redirectTo = $derived.by((): GateRedirect | undefined => {
    if (require === 'signed-in') {
      if (user !== null) return undefined;
      const search = `?${new URLSearchParams({ returnUrl: requestedUrl }).toString()}`;
      return { route: '/(auth)/sign-in', search };
    }
    return signedInOnArrival ? { route: '/(app)/membership', search: '' } : undefined;
  });

  const decided = $derived(
    require === 'signed-in' ? user !== undefined : signedInOnArrival !== undefined,
  );
  const allowed = $derived(decided && redirectTo === undefined);

  $effect(() => {
    if (redirectTo) onRedirect(redirectTo);
  });
</script>

{#if allowed}
  {@render children()}
{/if}
