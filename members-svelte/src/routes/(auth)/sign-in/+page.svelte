<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { ResolvedPathname } from '$app/types';
  import { getMembers } from '#lib/context/get-members.ts';
  import SignIn from '#lib/sign-in/SignIn.svelte';

  const { session, request, member } = getMembers();

  // SignIn passes a same-origin path: safeReturnUrl(returnUrl), or /membership.
  function navigate(url: string) {
    const href = url as ResolvedPathname;
    return goto(href);
  }
</script>

<SignIn
  {session}
  {request}
  {member}
  message={page.url.searchParams.get('message')}
  returnUrl={page.url.searchParams.get('returnUrl')}
  onNavigate={navigate}
/>
