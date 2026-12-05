<script lang="ts">
  // Every admin page sits in this group, behind the admin gate.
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
  require="admin"
  onRedirect={(route) => void goto(resolve(route), { replaceState: true })}
>
  {@render children()}
</AuthGate>
