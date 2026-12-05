<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import SignIn from '#lib/sign-in/SignIn.svelte';

  const { session } = getAdmin();
</script>

<SignIn
  {session}
  message={page.url.searchParams.get('message')}
  onSignedIn={() => void goto(resolve('/(app)'))}
/>
