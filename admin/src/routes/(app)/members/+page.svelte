<script lang="ts">
  import { membersApi } from '#lib/api/members-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import Members from '#lib/members/Members.svelte';

  const { request } = getAdmin();
</script>

<Members api={membersApi(request)} />
