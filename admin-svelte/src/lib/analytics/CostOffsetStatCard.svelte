<script lang="ts">
  import type { CostOffsetRateResponse } from '../api-types/analytics-api.types';
  import type { Resource } from '../resource.svelte';

  let { resource }: { resource: Resource<CostOffsetRateResponse> } = $props();

  const hasError = $derived(resource.error !== undefined);
  const data = $derived(resource.loading || hasError ? undefined : resource.value);
  const pct = $derived(data && data.total > 0 ? Math.round(data.rate * 100).toString() : '0');
</script>

<div class="cost-offset">
  {#if resource.loading}
    <p class="stat-status" aria-live="polite">Loading cost offset data…</p>
  {:else if hasError}
    <p class="stat-status stat-status--error" role="alert">Failed to load cost offset data.</p>
  {:else if !data || data.total === 0}
    <p class="stat-status">No match requests in the last 30 days.</p>
  {:else}
    <p class="stat-value">
      <strong>{data.withOffset} of {data.total} ({pct}%)</strong>
      selected a Cost Offset in the last 30 days.
    </p>
  {/if}
</div>

<style>
  .cost-offset {
    display: block;
    margin-block-end: var(--space-s);
  }

  .stat-status {
    margin: 0;
    color: var(--color-ink-soft);
  }

  .stat-status--error {
    color: var(--color-error);
  }

  .stat-value {
    margin: 0;
    font-size: var(--step-0);
    line-height: 1.5;
  }
</style>
