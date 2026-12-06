<script lang="ts">
  // Sign-in pages: a signed-in user goes to /membership.
  import type { Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { ResolvedPathname } from '$app/types';
  import AuthGate from '#lib/components/AuthGate.svelte';
  import type { GateRedirect } from '#lib/components/gate-redirect.ts';
  import { getMembers } from '#lib/context/get-members.ts';

  let { children }: { children: Snippet } = $props();

  const { member } = getMembers();

  function redirect({ route, search }: GateRedirect) {
    // The query (returnUrl) rides on the resolved path.
    const href = `${resolve(route)}${search}` as ResolvedPathname;
    void goto(href, { replaceState: true });
  }
</script>

<AuthGate
  user={member.user}
  require="signed-out"
  requestedUrl={page.url.pathname + page.url.search}
  onRedirect={redirect}
>
  {@render children()}
</AuthGate>
