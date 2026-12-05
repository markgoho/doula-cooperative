<script lang="ts">
  import { resolve } from '$app/paths';
  import SortableHeader from '../components/SortableHeader.svelte';
  import Tag from '../components/Tag.svelte';
  import { getRelativeTime } from '../match-requests/match-request.utilities';
  import type { Resource } from '../resource.svelte';
  import { createTableSortState } from '../shared/table-sort-state.svelte';
  import type { ListMessagesResponse } from '../types/admin.types';
  import { sortMessages, type MessageSortColumn } from './sort-messages';

  let { resource }: { resource: Resource<ListMessagesResponse> } = $props();

  const sortState = createTableSortState<MessageSortColumn>({
    defaultColumn: 'submitted',
    defaultDirection: 'desc',
  });

  const sortedMessages = $derived(
    sortMessages(resource.value?.messages ?? [], sortState.column, sortState.direction),
  );
</script>

<section class="messages-section">
  <h2>All Messages</h2>
  {#if resource.loading}
    <p class="loading">Loading messages...</p>
  {:else if resource.error}
    <p class="error" role="alert">Failed to load messages. Please try again.</p>
  {:else}
    <table class="messages-table">
      <thead>
        <tr>
          <th>Status</th>
          <SortableHeader column="name" {sortState}>Name</SortableHeader>
          <th>Email</th>
          <SortableHeader column="submitted" {sortState}>Submitted</SortableHeader>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each sortedMessages as message (message.id)}
          <tr>
            <td>
              <Tag
                label={message.sent ? 'Processed' : 'Pending'}
                color={message.sent ? 'default' : 'accent'}
                size="small"
              />
            </td>
            <td class="name-cell">{message.contactName || '—'}</td>
            <td class="email-cell">
              <a href="mailto:{message.email}" class="email-link">{message.email}</a>
            </td>
            <td class="submitted-cell">
              <span class="relative-time">{getRelativeTime(message.submitted)}</span>
            </td>
            <td>
              <a
                href={resolve('/(app)/messages/[id]', { id: message.id })}
                class="view-link"
                aria-label="View message details"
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
            <td colspan="5" class="empty-state">No messages found.</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</section>

<style lang="scss">
  // Sortable <th>s render inside SortableHeader, so header-cell rules reach them with :global(th).
  .messages-section {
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

  .messages-table {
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

  .email-cell {
    .email-link {
      color: var(--color-primary);
      text-decoration: none;
      font-size: var(--step--1);

      &:hover {
        text-decoration: underline;
      }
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

  .messages-table td.empty-state {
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
    .messages-table {
      font-size: var(--step--1);

      :global(th),
      td {
        padding: var(--space-3xs) var(--space-xs);
      }
    }
  }
</style>
