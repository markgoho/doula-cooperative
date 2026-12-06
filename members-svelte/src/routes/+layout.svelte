<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import '../app.scss';
  import Footer from '#lib/components/Footer.svelte';
  import Header from '#lib/components/Header.svelte';
  import VerificationBanner from '#lib/components/VerificationBanner.svelte';
  import { provideMembers } from '#lib/context/provide-members.ts';

  let { children }: { children: Snippet } = $props();

  const { session, member } = provideMembers();
</script>

<Header user={member.user} member={member.value} pathname={page.url.pathname} />
{#if member.user && !member.user.emailVerified}
  <VerificationBanner {session} />
{/if}
<main class="main container">
  {@render children()}
</main>
<Footer />
