<script lang="ts">
  // Sign-in pages: an admin who is already signed in goes to the dashboard.
  import type { Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import AuthGate from '#lib/components/AuthGate.svelte';
  import { getAdmin } from '#lib/context/get-admin.ts';

  let { children }: { children: Snippet } = $props();

  const { session } = getAdmin();
</script>

<AuthGate
  {session}
  require="signed-out"
  onRedirect={(route) => void goto(resolve(route), { replaceState: true })}
>
  {@render children()}
</AuthGate>
