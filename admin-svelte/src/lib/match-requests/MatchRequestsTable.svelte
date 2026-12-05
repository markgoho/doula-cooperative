<script lang="ts">
  import { resolve } from '$app/paths';
  import SortableHeader from '../components/SortableHeader.svelte';
  import Tag from '../components/Tag.svelte';
  import type { Resource } from '../resource.svelte';
  import { createTableSortState } from '../shared/table-sort-state.svelte';
  import type { ListMatchRequestsResponse } from '../types/admin.types';
  import { formatDate } from './format-date';
  import { SERVICE_LABELS } from './match-request.constants';
  import {
    getRelativeTime,
    isValidDueDate,
    parseDueDate,
    type DueDate,
  } from './match-request.utilities';
  import { sortMatchRequests, type MatchRequestSortColumn } from './sort-match-requests';

  const VISIBLE_SERVICES = 3;

  let { resource }: { resource: Resource<ListMatchRequestsResponse> } = $props();

  const sortState = createTableSortState<MatchRequestSortColumn>({
    defaultColumn: 'submitted',
    defaultDirection: 'desc',
  });

  const sortedRequests = $derived(
    sortMatchRequests(resource.value?.requests ?? [], sortState.column, sortState.direction),
  );

  function formatDueDate(dueDate: DueDate): string {
    return isValidDueDate(dueDate) ? formatDate(parseDueDate(dueDate), 'short') : '—';
  }
</script>

<section class="requests-section">
  <h2>All Match Requests</h2>
  {#if resource.loading}
    <p class="loading">Loading match requests...</p>
  {:else if resource.error}
    <p class="error" role="alert">Failed to load match requests. Please try again.</p>
  {:else}
    <table class="requests-table">
      <thead>
        <tr>
          <th>Status</th>
          <SortableHeader column="name" {sortState}>Name</SortableHeader>
          <th>Contact</th>
          <SortableHeader column="dueDate" {sortState}>Due Date</SortableHeader>
          <th>Services</th>
          <SortableHeader column="submitted" {sortState}>Submitted</SortableHeader>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each sortedRequests as request (request.id)}
          {@const remaining = Math.max(0, request.services.length - VISIBLE_SERVICES)}
          <tr class:pending-row={!request.sent}>
            <td>
              <Tag
                label={request.sent ? 'Processed' : 'Pending'}
                color={request.sent ? 'default' : 'accent'}
                size="small"
              />
            </td>
            <td class="name-cell">{request.name || '—'}</td>
            <td class="contact-cell">
              <div class="contact-info">
                <a href="mailto:{request.email}" class="email-link">{request.email}</a>
                <a href="tel:{request.phone}" class="phone-link">{request.phone}</a>
              </div>
            </td>
            <td>{formatDueDate(request.estimatedDueDate)}</td>
            <td class="services-cell">
              <div class="services-badges">
                {#each request.services.slice(0, VISIBLE_SERVICES) as service, index (index)}
                  <span class="service-badge">{SERVICE_LABELS[service] ?? service}</span>
                {/each}
                {#if remaining > 0}
                  <span class="service-badge more-badge">+{remaining}</span>
                {/if}
              </div>
            </td>
            <td class="submitted-cell">
              <span class="relative-time">{getRelativeTime(request.submitted)}</span>
            </td>
            <td>
              <a
                href={resolve('/(app)/match-requests/[id]', { id: request.id })}
                class="view-link"
                aria-label="View match request details"
                title="View details"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  fill="currentColor"
                  viewBox="0 0 256 256"
                >
                  <path
                    d="M247.31,124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57,61.26,162.88,48,128,48S61.43,61.26,36.34,86.35C17.51,105.18,9,124,8.69,124.76a8,8,0,0,0,0,6.5c.35.79,8.82,19.57,27.65,38.4C61.43,194.74,93.12,208,128,208s66.57-13.26,91.66-38.34c18.83-18.83,27.3-37.61,27.65-38.4A8,8,0,0,0,247.31,124.76ZM128,192c-30.78,0-57.67-11.19-79.93-33.25A133.47,133.47,0,0,1,25,128,133.33,133.33,0,0,1,48.07,97.25C70.33,75.19,97.22,64,128,64s57.67,11.19,79.93,33.25A133.46,133.46,0,0,1,231.05,128C223.84,141.46,192.43,192,128,192Zm0-112a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Z"
                  ></path>
                </svg>
              </a>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="7" class="empty-state">No match requests found</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style lang="scss">
  // Sortable <th>s render inside SortableHeader, so header-cell rules reach them with :global(th).
  .requests-section {
    padding: var(--space-m);
    overflow-x: auto;
    background: var(--color-surface);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-line);
    margin-block-end: var(--space-l);

    h2 {
      margin-block-start: 0;
      margin-block-end: var(--space-m);
      color: var(--color-ink);
    }
  }

  .requests-table {
    width: 100%;
    border-collapse: collapse;

    :global(th),
    td {
      padding: var(--space-2xs) var(--space-s);
      text-align: left;
      border-block-end: 1px solid var(--color-line);
    }

    thead {
      background: var(--color-sand);

      :global(th) {
        font-weight: var(--font-weight-semibold);
        color: var(--color-ink);
        font-size: var(--step--1);
      }
    }

    tbody {
      tr {
        transition: background 0.2s;

        &:hover {
          background: color-mix(in oklch, var(--color-primary-soft) 50%, var(--color-surface));
        }

        &.pending-row {
          background: var(--color-primary-soft);
        }
      }

      td {
        font-size: var(--step--1);
        color: var(--color-ink);
      }
    }
  }

  .name-cell {
    font-weight: var(--font-weight-semibold);
  }

  .contact-cell {
    .contact-info {
      display: flex;
      flex-direction: column;
      gap: var(--space-3xs);
    }

    .email-link,
    .phone-link {
      color: var(--color-primary);
      text-decoration: none;
      font-size: var(--step--1);

      &:hover {
        text-decoration: underline;
      }
    }
  }

  .services-cell {
    .services-badges {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-3xs);
    }

    .service-badge {
      display: inline-block;
      padding: 0.15em 0.7em;
      background: var(--color-sand);
      color: var(--color-ink);
      border-radius: 999px;
      font-size: var(--step--2);
      font-weight: var(--font-weight-semibold);
      white-space: nowrap;
    }

    .more-badge {
      background: var(--color-sand);
      color: var(--color-ink-soft);
    }
  }

  .submitted-cell {
    .relative-time {
      font-size: var(--step--1);
      color: var(--color-ink-soft);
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

  .requests-table td.empty-state {
    text-align: center;
    color: var(--color-ink-soft);
    padding: var(--space-l);
  }

  // View link (eye icon)
  .view-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2.75rem;
    min-height: 2.75rem;
    border-radius: 999px;
    color: var(--color-primary);
    transition: color 0.2s;
    text-decoration: none;

    &:hover {
      color: var(--color-primary-strong);
    }

    svg {
      display: block;
    }
  }

  @media (max-width: 768px) {
    .requests-table {
      font-size: var(--step--1);

      :global(th),
      td {
        padding: var(--space-3xs) var(--space-xs);
      }

      // Hide less critical columns on mobile
      :global(th:nth-child(6)),
      td:nth-child(6) {
        display: none;
      }
    }

    .services-badges {
      flex-direction: column;
    }
  }
</style>
