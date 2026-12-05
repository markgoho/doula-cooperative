<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { membersApi } from '#lib/api/members-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import MemberDetail from '#lib/members/MemberDetail.svelte';

  const { request } = getAdmin();
  const api = membersApi(request);
</script>

{#key page.params.uid}
  <MemberDetail
    {api}
    uid={page.params.uid ?? ''}
    onDeleted={() => void goto(resolve('/(app)/members'))}
  />
{/key}
