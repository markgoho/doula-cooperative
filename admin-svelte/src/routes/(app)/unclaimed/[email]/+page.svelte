<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { unclaimedApi } from '#lib/api/unclaimed-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import UnclaimedProfileDetail from '#lib/unclaimed/UnclaimedProfileDetail.svelte';

  const { request } = getAdmin();
  const api = unclaimedApi(request);
  const email = $derived(page.params.email ?? '');

  // Show the address readably (/unclaimed/a@b.com, not a%40b.com), as the Angular router did.
  $effect(() => {
    const canonical = new URL(resolve('/(app)/unclaimed/[email]', { email }), page.url.origin)
      .pathname;
    if (page.url.pathname !== canonical) {
      void goto(resolve('/(app)/unclaimed/[email]', { email }), { replaceState: true });
    }
  });
</script>

<UnclaimedProfileDetail
  {api}
  {email}
  onDeleted={() => void goto(resolve('/(app)/unclaimed'))}
  onEmailUpdated={(newEmail: string) =>
    void goto(resolve('/(app)/unclaimed/[email]', { email: newEmail }))}
/>
