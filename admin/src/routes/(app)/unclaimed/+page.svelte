<script lang="ts">
  import { unclaimedApi } from '#lib/api/unclaimed-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import UnclaimedProfiles from '#lib/unclaimed/UnclaimedProfiles.svelte';

  const { request } = getAdmin();
</script>

<UnclaimedProfiles api={unclaimedApi(request)} />
