<script lang="ts">
  import type { AnalyticsApi } from '../api/analytics-api';
  import { createResource } from '../resource.svelte';
  import CostOffsetStatCard from './CostOffsetStatCard.svelte';
  import MatchRequestMap from './MatchRequestMap.svelte';
  import SignupsBarChart from './SignupsBarChart.svelte';
  import TopPagesList from './TopPagesList.svelte';

  let { api }: { api: AnalyticsApi } = $props();

  // Each card loads on its own, so one failing endpoint leaves the others intact.
  const memberSignups = createResource(() => api.getMemberSignups());
  const costOffsetRate = createResource(() => api.getCostOffsetRate());
  const matchRequestLocations = createResource(() => api.getMatchRequestLocations());
  const topPages = createResource(() => api.getTopPages());
</script>

<div class="analytics">
  <h1>Analytics</h1>

  <section aria-labelledby="membership-heading">
    <h2 id="membership-heading">Membership</h2>
    <SignupsBarChart resource={memberSignups} />
  </section>

  <section aria-labelledby="match-requests-heading">
    <h2 id="match-requests-heading">Match Requests</h2>
    <CostOffsetStatCard resource={costOffsetRate} />
    <MatchRequestMap resource={matchRequestLocations} />
  </section>

  <section aria-labelledby="website-heading">
    <h2 id="website-heading">Website</h2>
    <TopPagesList resource={topPages} />
  </section>
</div>

<style>
  .analytics {
    display: block;
  }

  section {
    margin-block-end: var(--space-l);
  }

  section h2 {
    margin-block-end: var(--space-xs);
  }
</style>
