<script lang="ts">
  // Route guard for a group of pages. `admin`: only an admin sees the pages;
  // signed out → /sign-in, signed in without the admin claim →
  // /sign-in?message=unauthorized. `signed-out`: the sign-in pages; an admin
  // who is already signed in goes to the dashboard.
  import type { Snippet } from 'svelte';
  import type { Session, SignedInUser } from '../session/session';

  /** Where the gate sends someone, as a route id for resolve(). */
  type GateRedirect = '/(auth)/sign-in' | '/(auth)/sign-in?message=unauthorized' | '/(app)';

  let {
    session,
    require,
    onRedirect,
    children,
  }: {
    session: Session;
    require: 'admin' | 'signed-out';
    /** Navigates away (the layout passes goto). */
    onRedirect: (route: GateRedirect) => void;
    children: Snippet;
  } = $props();

  // undefined until the session reports in (Firebase restores it asynchronously).
  let user = $state<SignedInUser | null | undefined>(undefined);
  $effect(() =>
    session.onChange((next) => {
      user = next;
    }),
  );

  const redirectTo = $derived.by((): GateRedirect | undefined => {
    if (user === undefined) return undefined;
    if (require === 'admin') {
      if (!user) return '/(auth)/sign-in';
      return user.isAdmin ? undefined : '/(auth)/sign-in?message=unauthorized';
    }
    return user?.isAdmin ? '/(app)' : undefined;
  });

  const allowed = $derived(user !== undefined && redirectTo === undefined);

  $effect(() => {
    if (redirectTo) onRedirect(redirectTo);
  });
</script>

{#if allowed}
  {@render children()}
{/if}
