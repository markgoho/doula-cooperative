<script lang="ts">
  import Analytics from '#lib/analytics/Analytics.svelte';
  import { cachedAnalyticsApi } from '#lib/analytics/cached-analytics-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';

  const { request } = getAdmin();
</script>

<Analytics api={cachedAnalyticsApi(request)} />
