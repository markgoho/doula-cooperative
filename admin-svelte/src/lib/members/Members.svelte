<script lang="ts">
  import type { MembersApi } from '../api/members-api';
  import { createResource } from '../resource.svelte';
  import ActiveMembersTable from './ActiveMembersTable.svelte';

  let { api }: { api: Pick<MembersApi, 'listMembers'> } = $props();

  // Loads on every visit, so the list is fresh after a change on a member page.
  const membersResource = createResource(() => api.listMembers());

  const loaded = $derived(membersResource.error ? undefined : membersResource.value);
</script>

<h1>Members</h1>

{#if loaded?.warning}
  <div class="warning-banner" role="alert">
    {loaded.warning}
  </div>
{/if}

<div class="header-stats">
  <span>Total Members: {loaded?.total ?? 0}</span>
</div>

<ActiveMembersTable
  members={loaded?.members ?? []}
  loading={membersResource.loading}
  error={membersResource.error}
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

  // Shown when the API skipped records it could not read.
  .warning-banner {
    margin-block-end: var(--space-s);
    padding: var(--space-xs) var(--space-s);
    border-radius: var(--border-radius-md);
    background: var(--color-warning-soft);
    color: var(--color-ink);
    font-size: var(--step--1);
  }
</style>
