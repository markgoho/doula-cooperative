<script lang="ts">
  import { page } from '$app/state';
  import { matchRequestsApi } from '#lib/api/match-requests-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import MatchRequestDetail from '#lib/match-requests/MatchRequestDetail.svelte';

  const { request } = getAdmin();
  const api = matchRequestsApi(request);
</script>

<MatchRequestDetail {api} id={page.params.id ?? ''} />
