<script lang="ts">
  // Firebase's emailed action links point here; keep the path and its query
  // params (mode, oobCode, continueUrl, lang) unchanged. Outside both gates.
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { ResolvedPathname } from '$app/types';
  import AuthActions from '#lib/auth-actions/AuthActions.svelte';
  import { getMembers } from '#lib/context/get-members.ts';

  const { session, request } = getMembers();

  // AuthActions builds its paths (plus a query) with resolve().
  function navigate(url: string) {
    const href = url as ResolvedPathname;
    return goto(href);
  }
</script>

<AuthActions
  {session}
  {request}
  mode={page.url.searchParams.get('mode')}
  oobCode={page.url.searchParams.get('oobCode')}
  continueUrl={page.url.searchParams.get('continueUrl')}
  onNavigate={navigate}
/>
