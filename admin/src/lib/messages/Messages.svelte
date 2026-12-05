<script lang="ts">
  import type { MessagesApi } from '../api/messages-api';
  import { createResource } from '../resource.svelte';
  import MessagesTable from './MessagesTable.svelte';

  let { api }: { api: MessagesApi } = $props();

  const messages = createResource(() => api.list(100, 0, 'all'));
</script>

<h1>Messages</h1>
<div class="header-stats">
  <div class="stat-card">
    <span class="stat-label">Total Messages</span>
    <span class="stat-value">{messages.value?.total ?? 0}</span>
  </div>
  <div class="stat-card stat-card--pending">
    <span class="stat-label">Pending</span>
    <span class="stat-value">{messages.value?.pendingCount ?? 0}</span>
  </div>
  <div class="stat-card">
    <span class="stat-label">Processed</span>
    <span class="stat-value">{messages.value?.processedCount ?? 0}</span>
  </div>
</div>

<MessagesTable resource={messages} />

<style lang="scss">
  // Counts at the top of the page.

  // Three across even on a phone; each card keeps a sensible width on desktop.
  .header-stats {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6.5rem, 12rem));
    gap: var(--space-xs);
    margin-block-end: var(--space-m);
  }

  .stat-card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3xs);
    padding: var(--space-xs) var(--space-s);
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);

    &--pending {
      background: var(--color-primary-soft);
      border-color: transparent;
    }
  }

  .stat-label {
    font-size: var(--step--1);
    color: var(--color-ink-soft);
    font-weight: var(--font-weight-semibold);
  }

  .stat-card--pending .stat-label {
    color: var(--color-ink);
  }

  .stat-value {
    font-size: var(--step-3);
    color: var(--color-ink);
    font-weight: var(--font-weight-boldest);
    line-height: 1;
  }
</style>
