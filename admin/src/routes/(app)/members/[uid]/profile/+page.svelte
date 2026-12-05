<script lang="ts">
  import { page } from '$app/state';
  import { membersApi } from '#lib/api/members-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import MemberProfilePreview from '#lib/members/MemberProfilePreview.svelte';

  const { request } = getAdmin();
  const api = membersApi(request);
</script>

{#key page.params.uid}
  <MemberProfilePreview {api} uid={page.params.uid ?? ''} />
{/key}
