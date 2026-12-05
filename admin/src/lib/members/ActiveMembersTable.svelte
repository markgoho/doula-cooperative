<script lang="ts">
  import { resolve } from '$app/paths';
  import type { ApiMemberResponse } from '../api-types/api-member-response';
  import SortableHeader from '../components/SortableHeader.svelte';
  import Tag from '../components/Tag.svelte';
  import { createTableSortState } from '../shared/table-sort-state.svelte';
  import { formatMemberDate } from './format-member-date';
  import { sortMembers, type MemberSortColumn } from './sort-members';

  let {
    members,
    loading,
    error,
  }: { members: readonly ApiMemberResponse[]; loading: boolean; error: unknown } = $props();

  const sortState = createTableSortState<MemberSortColumn>({
    defaultColumn: 'created',
    defaultDirection: 'desc',
  });

  const sortedMembers = $derived(sortMembers(members, sortState.column, sortState.direction));
</script>

<section class="members-section">
  <h2>Active Members</h2>
  {#if loading}
    <p class="loading">Loading members...</p>
  {:else if error}
    <p class="error">Failed to load members. Please try again.</p>
  {:else}
    <table class="members-table">
      <thead>
        <tr>
          <SortableHeader column="name" {sortState}>Name</SortableHeader>
          <SortableHeader column="email" {sortState}>Email</SortableHeader>
          <SortableHeader column="membership" {sortState}>Membership</SortableHeader>
          <SortableHeader column="created" {sortState}>Created</SortableHeader>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each sortedMembers as member (member.uid)}
          <tr>
            <td>{member.name || '—'}</td>
            <td>{member.email}</td>
            <td>
              <Tag label={member.membershipActive ? 'Active' : 'Inactive'} size="small" />
            </td>
            <td>{formatMemberDate(member.createdAt, 'date')}</td>
            <td>
              <a href={resolve('/(app)/members/[uid]', { uid: member.uid })} class="button small">
                View
              </a>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="5" class="empty-state">No members found</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style lang="scss">
  // Port of the rules admin/users/admin-table-shared.scss applies to this table.
  .members-section {
    overflow-x: auto;
    background: var(--color-surface);
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-line);
    margin-block-end: var(--space-l);

    h2 {
      margin-block-start: 0;
    }
  }

  .loading {
    text-align: center;
    color: var(--color-ink-soft);
    padding: var(--space-l);
  }

  .error {
    text-align: center;
    color: var(--color-error);
    padding: var(--space-l);
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
  }

  .members-table {
    width: 100%;
    border-collapse: collapse;

    // The sortable <th>s are rendered by SortableHeader.
    :global(th),
    td {
      padding: var(--space-2xs) var(--space-s);
      text-align: left;
      border-block-end: 1px solid var(--color-line);
    }

    thead {
      background: var(--color-sand);

      :global(th) {
        font-weight: var(--font-weight-bold);
        color: var(--color-ink);
        font-size: var(--step--1);
      }
    }

    tbody {
      tr:hover {
        background: color-mix(in oklch, var(--color-primary-soft) 50%, var(--color-surface));
      }

      td {
        color: var(--color-ink);
        font-size: var(--step--1);
      }
    }

    .empty-state {
      text-align: center;
      color: var(--color-ink-soft);
      padding: var(--space-l);
    }
  }
</style>
