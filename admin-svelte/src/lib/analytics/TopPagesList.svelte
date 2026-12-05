<script lang="ts">
  import type { TopPagesResponse } from '../api-types/analytics-api.types';
  import type { Resource } from '../resource.svelte';

  let { resource }: { resource: Resource<TopPagesResponse> } = $props();

  const hasError = $derived(resource.error !== undefined);
  const pages = $derived(resource.loading || hasError ? [] : (resource.value?.pages ?? []));
</script>

{#if resource.loading}
  <p class="pages-status" aria-live="polite">Loading top pages…</p>
{:else if hasError}
  <p class="pages-status pages-status--error" role="alert">Failed to load top pages.</p>
{:else if pages.length === 0}
  <p class="pages-status">No page data available.</p>
{:else}
  <ol class="pages-list">
    {#each pages as page (page.path)}
      <li class="page-item">
        <span class="page-title">{page.title}</span>
        <span class="page-path">{page.path}</span>
        <span class="page-views">{page.views} views</span>
      </li>
    {/each}
  </ol>
{/if}

<style>
  .pages-status {
    color: var(--color-ink-soft);
  }

  .pages-status--error {
    color: var(--color-error);
  }

  .pages-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
  }

  /* Title above its path, view count on the right. */
  .page-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--space-s);
    align-items: baseline;
    padding-block: var(--space-2xs);
    border-block-end: 1px solid var(--color-line);
  }

  .page-title {
    grid-column: 1;
    font-weight: var(--font-weight-medium);
  }

  .page-title:empty {
    display: none;
  }

  .page-path {
    grid-column: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--color-ink-soft);
    font-size: var(--step--2);
    font-family: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
  }

  .page-views {
    grid-column: 2;
    grid-row: 1;
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    white-space: nowrap;
  }
</style>
