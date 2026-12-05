<script lang="ts">
  import { matchRequestsApi } from '#lib/api/match-requests-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import MatchRequests from '#lib/match-requests/MatchRequests.svelte';

  const { request } = getAdmin();
</script>

<MatchRequests api={matchRequestsApi(request)} />
