<script lang="ts" generics="TColumn extends string">
  import type { Snippet } from 'svelte';
  import type { TableSortState } from '../shared/table-sort-state.svelte';

  let {
    column,
    sortState,
    children,
  }: { column: TColumn; sortState: TableSortState<TColumn>; children: Snippet } = $props();

  const isActive = $derived(sortState.column === column);
  const ariaSort = $derived.by(() => {
    if (!isActive) return 'none';
    return sortState.direction === 'asc' ? 'ascending' : 'descending';
  });
</script>

<th class="sortable" aria-sort={ariaSort} onclick={() => sortState.sort(column)}>
  {@render children()}
  {#if isActive}
    <span class="sort-indicator">{sortState.direction === 'asc' ? '↑' : '↓'}</span>
  {/if}
</th>

<style lang="scss">
  // Port of portal-styles/_sortable-header.scss (which targets Angular's :host).
  .sortable {
    cursor: pointer;
    user-select: none;
    transition: background 0.2s;

    &:hover {
      background: var(--color-primary-soft);
    }
  }

  .sort-indicator {
    margin-inline-start: var(--space-3xs);
    color: var(--color-primary);
  }
</style>
