<script lang="ts">
  import { settingsApi } from '#lib/api/settings-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import Dashboard from '#lib/dashboard/Dashboard.svelte';
  import { apiDashboardCounts } from '#lib/dashboard/api-dashboard-counts.ts';

  const { request } = getAdmin();
</script>

<Dashboard loadCounts={apiDashboardCounts(request)} settings={settingsApi(request)} />
