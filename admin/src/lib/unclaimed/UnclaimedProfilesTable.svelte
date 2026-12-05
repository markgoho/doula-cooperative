<script lang="ts">
  import { resolve } from '$app/paths';
  import SortableHeader from '../components/SortableHeader.svelte';
  import Tag from '../components/Tag.svelte';
  import { createTableSortState } from '../shared/table-sort-state.svelte';
  import type { UnclaimedProfile } from '../types/admin.types';
  import { formatDate } from './format-date';
  import {
    sortUnclaimedProfiles,
    type UnclaimedProfileSortColumn,
  } from './sort-unclaimed-profiles';

  let {
    profiles,
    loading,
    failed,
  }: {
    profiles: readonly UnclaimedProfile[] | undefined;
    loading: boolean;
    failed: boolean;
  } = $props();

  const sortState = createTableSortState<UnclaimedProfileSortColumn>({
    defaultColumn: 'nextPayment',
    defaultDirection: 'desc',
  });

  const sortedProfiles = $derived(
    sortUnclaimedProfiles(profiles ?? [], sortState.column, sortState.direction),
  );
</script>

<section class="unclaimed-section">
  <h2>Unclaimed Profiles</h2>
  <p class="section-description">
    These members have migrated profiles but haven't yet claimed them by creating an account.
  </p>
  {#if loading}
    <p class="loading">Loading unclaimed profiles...</p>
  {:else if failed}
    <p class="error">Failed to load unclaimed profiles. Please try again.</p>
  {:else}
    <table class="members-table">
      <thead>
        <tr>
          <SortableHeader column="name" {sortState}>Name</SortableHeader>
          <SortableHeader column="email" {sortState}>Email</SortableHeader>
          <SortableHeader column="hasProfile" {sortState}>Has Profile</SortableHeader>
          <SortableHeader column="nextPayment" {sortState}>Next Payment</SortableHeader>
          <th class="actions-cell">Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each sortedProfiles as profile (profile.email)}
          <tr>
            <td>{profile.name}</td>
            <td>{profile.email}</td>
            <td class="has-profile-cell">
              {#if profile.slug}
                <a
                  href="https://www.doulacooperative.com/doulas/{profile.slug}/"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="profile-link"
                >
                  <Tag label="Yes" size="small" />
                </a>
              {:else}
                <Tag label="No" size="small" />
              {/if}
            </td>
            <td class="date-cell">{formatDate(profile.nextPayment)}</td>
            <td class="actions-cell">
              <a
                href={resolve('/(app)/unclaimed/[email]', { email: profile.email })}
                class="view-link"
                aria-label="View profile for {profile.email}"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M12 5C7 5 2.73 8.11 1 12.5C2.73 16.89 7 20 12 20C17 20 21.27 16.89 23 12.5C21.27 8.11 17 5 12 5ZM12 17.5C9.24 17.5 7 15.26 7 12.5C7 9.74 9.24 7.5 12 7.5C14.76 7.5 17 9.74 17 12.5C17 15.26 14.76 17.5 12 17.5ZM12 9.5C10.34 9.5 9 10.84 9 12.5C9 14.16 10.34 15.5 12 15.5C13.66 15.5 15 14.16 15 12.5C15 10.84 13.66 9.5 12 9.5Z"
                    fill="currentColor"
                  />
                </svg>
              </a>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="5" class="empty-state">No unclaimed profiles found</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style lang="scss">
  // Table styles ported from the Angular admin-table-shared.scss (the parts this table uses).
  .unclaimed-section {
    overflow-x: auto;
    background: var(--color-surface);
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-line);
    margin-block-end: var(--space-l);

    h2 {
      margin-block-start: 0;
    }

    .section-description {
      color: var(--color-ink-soft);
      margin-block-end: var(--space-m);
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

      // Has Profile, Next Payment and Actions: compact, like their cells.
      :global(th:nth-child(n + 3)) {
        white-space: nowrap;
        width: 1%;
      }

      :global(th:nth-child(4)) {
        text-align: right;
      }

      :global(th:nth-child(5)) {
        text-align: center;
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

    .profile-link {
      text-decoration: none;
      color: inherit;

      &:hover :global(.tag) {
        outline: 2px solid var(--color-line-strong);
      }
    }

    // Compact columns - prevent wrapping to give email more space
    .has-profile-cell,
    .actions-cell,
    .date-cell {
      white-space: nowrap;
      width: 1%;
    }

    .date-cell {
      text-align: right;
    }

    .actions-cell {
      text-align: center;
    }

    .view-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--color-ink);
      transition: color 0.2s;

      svg {
        width: 20px;
        height: 20px;
        display: block;
      }

      &:hover {
        color: var(--color-primary);
      }
    }
  }
</style>
