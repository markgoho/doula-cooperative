<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { membersApi } from '#lib/api/members-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import MemberProfileEdit from '#lib/members/MemberProfileEdit.svelte';

  const { request } = getAdmin();
  const api = membersApi(request);
</script>

{#key page.params.uid}
  <MemberProfileEdit
    {api}
    uid={page.params.uid ?? ''}
    onCancel={() =>
      void goto(resolve('/(app)/members/[uid]/profile', { uid: page.params.uid ?? '' }))}
  />
{/key}
