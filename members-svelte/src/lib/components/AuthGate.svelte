<script lang="ts">
  // Route guard for a group of pages. `signed-in`: signed out → /sign-in with
  // the requested page as `returnUrl`. `signed-out` (sign-in pages): a signed-in
  // user goes to /membership.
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

  const redirectTo = $derived.by((): GateRedirect | undefined => {
    if (user === undefined) return undefined;
    if (require === 'signed-in') {
      if (user) return undefined;
      const search = `?${new URLSearchParams({ returnUrl: requestedUrl }).toString()}`;
      return { route: '/(auth)/sign-in', search };
    }
    return user ? { route: '/(app)/membership', search: '' } : undefined;
  });

  const allowed = $derived(user !== undefined && redirectTo === undefined);

  $effect(() => {
    if (redirectTo) onRedirect(redirectTo);
  });
</script>

{#if allowed}
  {@render children()}
{/if}
