<script lang="ts">
  import type { UnclaimedApi } from '../api/unclaimed-api';
  import { createResource } from '../resource.svelte';
  import UnclaimedProfilesTable from './UnclaimedProfilesTable.svelte';

  let { api }: { api: UnclaimedApi } = $props();

  const unclaimed = createResource(() => api.listUnclaimedProfiles());
  const totalUnclaimed = $derived(unclaimed.value?.total ?? 0);

  let refreshing = $state(false);
  let refreshResult = $state('');

  async function refreshPaymentDates(): Promise<void> {
    refreshing = true;
    refreshResult = '';

    try {
      const result = await api.refreshPaymentDates();
      refreshResult = `Updated ${result.updatedCount} of ${result.totalCount} profiles`;
      unclaimed.reload();
    } catch {
      refreshResult = 'Failed to refresh payment dates';
    } finally {
      refreshing = false;
    }
  }
</script>

<h1>Legacy Membership</h1>

<div class="header-stats">
  <span>Total Unclaimed: {totalUnclaimed}</span>
  <button
    class="button button--secondary small"
    onclick={refreshPaymentDates}
    disabled={refreshing}
  >
    {#if refreshing}
      Refreshing...
    {:else}
      Refresh Payment Dates
    {/if}
  </button>
</div>

{#if refreshResult}
  <p class="refresh-result" role="status">{refreshResult}</p>
{/if}

<UnclaimedProfilesTable
  profiles={unclaimed.value?.profiles}
  loading={unclaimed.loading}
  failed={unclaimed.error !== undefined}
/>

<style lang="scss">
  // Count line under the page title.
  .header-stats {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-m);
    margin-block-end: var(--space-s);
    font-size: var(--step-0);
    color: var(--color-ink-soft);
    font-weight: var(--font-weight-semibold);
  }

  .refresh-result {
    font-size: var(--step--1);
    color: var(--color-ink-soft);
    margin-block: var(--space-s);
  }
</style>
