<script lang="ts">
  import type { Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import 'leaflet/dist/leaflet.css';
  import '../app.scss';
  import Header from '#lib/components/Header.svelte';
  import { provideAdmin } from '#lib/context/provide-admin.ts';
  import type { SignedInUser } from '#lib/session/session.ts';

  let { children }: { children: Snippet } = $props();

  const { session } = provideAdmin();

  let user = $state<SignedInUser | null>(null);
  $effect(() =>
    session.onChange((next) => {
      user = next;
    }),
  );

  async function signOut() {
    await session.signOut();
    await goto(resolve('/(auth)/sign-in'));
  }
</script>

<Header {user} pathname={page.url.pathname} onSignOut={() => void signOut()} />
<main class="main container">
  {@render children()}
</main>
