<script lang="ts">
  import type { MemberSignupsResponse } from '../api-types/analytics-api.types';
  import type { Resource } from '../resource.svelte';

  let { resource }: { resource: Resource<MemberSignupsResponse> } = $props();

  const hasError = $derived(resource.error !== undefined);
  const days = $derived(resource.loading || hasError ? [] : (resource.value?.days ?? []));
  const maxCount = $derived(Math.max(...days.map((day) => day.count), 1));

  function barHeight(count: number): string {
    return `${Math.round((count / maxCount) * 100)}%`;
  }

  function formatDate(dateString: string): string {
    return dateString.split('-')[2] ?? dateString;
  }
</script>

<div class="signups">
  {#if resource.loading}
    <p class="chart-status" aria-live="polite">Loading signups…</p>
  {:else if hasError}
    <p class="chart-status chart-status--error" role="alert">Failed to load member signups.</p>
  {:else if days.length === 0}
    <p class="chart-status">No signups this month.</p>
  {:else}
    <div class="bar-chart" role="img" aria-label="Daily member signups this month">
      {#each days as day (day.date)}
        <div class="bar-col">
          <div
            class="bar"
            style:height={barHeight(day.count)}
            aria-label={`${day.date}: ${day.count} signups`}
          >
            <title>{day.date}: {day.count}</title>
          </div>
          <span class="bar-label">{formatDate(day.date)}</span>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .signups {
    display: block;
    container: signups / inline-size;
  }

  .chart-status {
    color: var(--color-ink-soft);
  }

  .chart-status--error {
    color: var(--color-error);
  }

  .bar-chart {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    align-items: end;
    height: 160px;
    gap: 4px;
    border-block-end: 1px solid var(--color-line);
    padding-block-end: 4px;
  }

  .bar-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    height: 100%;
    justify-content: flex-end;
  }

  .bar {
    width: 100%;
    min-height: 2px;
    background: var(--color-primary);
    border-radius: 2px 2px 0 0;
    transition: height 0.2s ease;
  }

  .bar-label {
    font-size: var(--step--2);
    font-variant-numeric: tabular-nums;
    color: var(--color-ink-soft);
    margin-block-start: 4px;
    white-space: nowrap;
  }

  /* A month of days does not fit at phone width: label every other day. */
  @container signups (max-width: 40rem) {
    .bar-col:nth-child(even) .bar-label {
      visibility: hidden;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bar {
      transition: none;
    }
  }
</style>
