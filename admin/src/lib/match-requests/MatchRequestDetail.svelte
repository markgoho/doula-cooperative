<script lang="ts">
  import { resolve } from '$app/paths';
  import type { MatchRequestsApi } from '../api/match-requests-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import Tag from '../components/Tag.svelte';
  import { createResource } from '../resource.svelte';
  import type { ReferralOutcome } from '../types/admin.types';
  import { formatDate } from './format-date';
  import { SERVICE_LABELS_LONG } from './match-request.constants';
  import { isValidDueDate, parseDueDate, type DueDate } from './match-request.utilities';

  type ConfirmAction = 'mark-processed' | 'mark-pending';

  const OUTCOME_LABELS: Record<ReferralOutcome, string> = {
    hired: 'Hired',
    not_hired: 'Not hired',
    not_a_fit: 'Not a fit',
  };

  const DIALOGS: Record<
    ConfirmAction,
    { title: string; message: string; confirmText: string; wasSent: boolean }
  > = {
    'mark-processed': {
      title: 'Mark as Processed',
      message:
        'Are you sure you want to mark this match request as processed? This indicates that the request has been sent to doulas.',
      confirmText: 'Mark as Processed',
      wasSent: true,
    },
    'mark-pending': {
      title: 'Mark as Pending',
      message:
        'Are you sure you want to mark this match request as pending? This indicates that the request has not yet been sent to doulas.',
      confirmText: 'Mark as Pending',
      wasSent: false,
    },
  };

  let { api, id }: { api: MatchRequestsApi; id: string } = $props();

  const detail = createResource(() => api.get(id));

  let dialogAction = $state<ConfirmAction>('mark-processed');
  let dialogOpen = $state(false);
  let actionInProgress = $state(false);
  let successMessage = $state<string>();
  let actionError = $state<string>();

  const dialog = $derived(DIALOGS[dialogAction]);
  const isBirthSupport = $derived(detail.value?.services.includes('birth-doula') ?? false);

  function dueDateText(dueDate: DueDate): string | undefined {
    return isValidDueDate(dueDate) ? formatDate(parseDueDate(dueDate), 'long') : undefined;
  }

  function outcomeLabel(outcome: ReferralOutcome | undefined): string {
    return outcome ? OUTCOME_LABELS[outcome] : 'No outcome yet';
  }

  function openDialog(action: ConfirmAction) {
    dialogAction = action;
    dialogOpen = true;
  }

  async function confirm() {
    const matchRequest = detail.value;
    if (!matchRequest) return;
    const { wasSent } = dialog;

    actionInProgress = true;
    successMessage = undefined;
    actionError = undefined;
    try {
      await api.updateStatus(matchRequest.id, wasSent);
      successMessage = `Match request marked as ${wasSent ? 'processed' : 'pending'}`;
      detail.reload();
    } catch (error) {
      console.error('Error updating match request status:', error);
      actionError = 'Failed to update match request status.';
    } finally {
      actionInProgress = false;
      dialogOpen = false;
    }
  }
</script>

{#snippet personIcon()}
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    fill="currentColor"
    viewBox="0 0 256 256"
  >
    <path
      d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24ZM74.08,197.5a64,64,0,0,1,107.84,0,87.83,87.83,0,0,1-107.84,0ZM96,120a32,32,0,1,1,32,32A32,32,0,0,1,96,120Zm97.76,66.41a79.66,79.66,0,0,0-36.06-28.75,48,48,0,1,0-59.4,0,79.66,79.66,0,0,0-36.06,28.75,88,88,0,1,1,131.52,0Z"
    ></path>
  </svg>
{/snippet}

{#snippet contactRows(email: string, phone: string, zipcode: string)}
  <dt>Email</dt>
  <dd>
    <a href="mailto:{email}" class="contact-link">{email}</a>
  </dd>

  <dt>Phone</dt>
  <dd>
    <a href="tel:{phone}" class="contact-link">{phone}</a>
  </dd>

  <dt>ZIP Code</dt>
  <dd>
    <a
      href="https://www.google.com/maps/search/{zipcode}"
      target="_blank"
      rel="noopener noreferrer"
      class="contact-link"
    >
      {zipcode}
    </a>
  </dd>
{/snippet}

{#snippet dateTime(value: string)}
  <time datetime={value}>{formatDate(value, 'dateTime')}</time>
{/snippet}

{#if detail.loading}
  <p class="loading">Loading match request...</p>
{:else if detail.error}
  <p class="error">Failed to load match request details. Please try again.</p>
{:else if detail.value}
  {@const matchRequest = detail.value}
  {@const dueDate = dueDateText(matchRequest.estimatedDueDate)}
  <div class="detail-header">
    <h1>{matchRequest.name}</h1>
    <div class="header-actions">
      <Tag
        label={matchRequest.sent ? 'Processed' : 'Pending'}
        color={matchRequest.sent ? 'default' : 'accent'}
      />
      {#if !matchRequest.sent}
        <button class="button" onclick={() => openDialog('mark-processed')}>
          Mark as Processed
        </button>
      {:else}
        <button class="button" onclick={() => openDialog('mark-pending')}>Mark as Pending</button>
      {/if}
    </div>
  </div>

  <div class="services-row">
    {#each matchRequest.services as service, index (index)}
      <Tag label={SERVICE_LABELS_LONG[service] ?? service} size="small" />
    {/each}
  </div>

  {#if successMessage}
    <AlertBanner variant="success">{successMessage}</AlertBanner>
  {/if}
  {#if actionError}
    <AlertBanner variant="error">{actionError}</AlertBanner>
  {/if}

  {#if isBirthSupport}
    <div class="detail-grid-top">
      <section class="info-card">
        <h2>
          {@render personIcon()}
          Contact Details
        </h2>
        <dl class="info-grid">
          {@render contactRows(matchRequest.email, matchRequest.phone, matchRequest.zipcode)}

          <dt>Submitted</dt>
          <dd>{formatDate(matchRequest.submitted, 'dateTime')}</dd>

          <dt>reCAPTCHA Score</dt>
          <dd>{matchRequest.recaptchaScore ?? 'N/A'}</dd>
        </dl>
      </section>

      <section class="info-card birth-details-card">
        <h2>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            fill="currentColor"
            viewBox="0 0 256 256"
          >
            <path
              d="M248,208h-8V128a16,16,0,0,0-16-16H168V48a16,16,0,0,0-16-16H56A16,16,0,0,0,40,48V208H32a8,8,0,0,0,0,16H248a8,8,0,0,0,0-16Zm-24-80v80H168V128ZM56,48h96V208H136V160a8,8,0,0,0-8-8H80a8,8,0,0,0-8,8v48H56Zm64,160H88V168h32ZM72,96a8,8,0,0,1,8-8H96V72a8,8,0,0,1,16,0V88h16a8,8,0,0,1,0,16H112v16a8,8,0,0,1-16,0V104H80A8,8,0,0,1,72,96Z"
            ></path>
          </svg>
          Birth Details
        </h2>
        <dl class="info-grid">
          <dt>Due Date</dt>
          <dd class="due-date-prominent">
            {#if dueDate}
              {dueDate}
            {:else}
              <span class="no-info">Not provided</span>
            {/if}
          </dd>

          {#if matchRequest.birthLocation}
            <dt>Birth Location</dt>
            <dd class="birth-location">{matchRequest.birthLocation}</dd>
          {/if}
        </dl>
      </section>
    </div>
  {:else}
    <section class="info-card full-width">
      <h2>
        {@render personIcon()}
        Contact & Timeline
      </h2>
      <dl class="info-grid">
        {@render contactRows(matchRequest.email, matchRequest.phone, matchRequest.zipcode)}

        <dt>Due Date</dt>
        <dd class="due-date">
          {#if dueDate}
            {dueDate}
          {:else}
            <span class="no-info">Not provided</span>
          {/if}
        </dd>

        <dt>Submitted</dt>
        <dd>{formatDate(matchRequest.submitted, 'dateTime')}</dd>

        <dt>reCAPTCHA Score</dt>
        <dd>{matchRequest.recaptchaScore ?? 'N/A'}</dd>
      </dl>
    </section>
  {/if}

  <section class="info-card full-width">
    <h2>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M100,56H40A16,16,0,0,0,24,72v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,100,56Zm0,80H40V72h60ZM216,56H156a16,16,0,0,0-16,16v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,216,56Zm0,80H156V72h60Z"
        ></path>
      </svg>
      Client Notes
    </h2>
    {#if matchRequest.otherInfo}
      <p class="client-notes">{matchRequest.otherInfo}</p>
    {:else}
      <p class="no-info">No additional information provided</p>
    {/if}
  </section>

  {#if matchRequest.insurance && matchRequest.insurance.length > 0}
    <section class="info-card full-width">
      <h2>[ICON] Insurance/Payment</h2>
      <ul class="insurance-list">
        {#each matchRequest.insurance as insurance, index (index)}
          <li>{insurance}</li>
        {/each}
      </ul>
    </section>
  {/if}

  <section class="info-card full-width">
    <h2 id="responses-heading">Responses</h2>
    {#if matchRequest.responses.members.length + matchRequest.responses.legacy.length === 0}
      <p class="no-info">No responses yet</p>
    {:else}
      <!-- A scrollable region must be keyboard-focusable. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="responses-table-wrapper"
        tabindex="0"
        role="region"
        aria-labelledby="responses-heading"
      >
        <table class="responses-table">
          <thead>
            <tr>
              <th scope="col">Doula</th>
              <th scope="col">Response</th>
              <th scope="col">Referral Outcome</th>
            </tr>
          </thead>
          <tbody>
            {#each matchRequest.responses.members as response (response.memberUid)}
              <tr>
                <th scope="row">
                  <a
                    href={resolve('/(app)/members/[uid]', { uid: response.memberUid })}
                    class="contact-link"
                  >
                    {response.memberName || 'Unknown member'}
                  </a>
                </th>
                <td data-label="Response">
                  {#if response.outreachSentAt}
                    <span class="response-line">
                      Outreach
                      {@render dateTime(response.outreachSentAt)}
                    </span>
                  {/if}
                  {#if response.offlineResponse}
                    {@const offline = response.offlineResponse}
                    <span class="response-line">
                      Offline Response recorded by {offline.recordedByName || 'Unknown'}
                      {@render dateTime(offline.recordedAt)}
                    </span>
                  {/if}
                </td>
                <td data-label="Referral Outcome">
                  <span class="response-line">{outcomeLabel(response.outcome)}</span>
                  {#if response.outcomeUpdatedAt}
                    <span class="response-line secondary">
                      Updated
                      {@render dateTime(response.outcomeUpdatedAt)}
                    </span>
                  {/if}
                </td>
              </tr>
            {/each}
            {#each matchRequest.responses.legacy as response, index (index)}
              <tr>
                <th scope="row">
                  {response.displayName}
                  <Tag label="Not yet migrated" size="small" />
                </th>
                <td data-label="Response">
                  <span class="response-line">
                    Offline Response recorded by {response.recordedByName || 'Unknown'}
                    {@render dateTime(response.recordedAt)}
                  </span>
                </td>
                <td data-label="Referral Outcome">
                  <span class="response-line">{outcomeLabel(response.outcome)}</span>
                  {#if response.outcomeUpdatedAt}
                    <span class="response-line secondary">
                      Recorded by a Referral Coordinator
                      {@render dateTime(response.outcomeUpdatedAt)}
                    </span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>
{/if}

<ConfirmDialog
  open={dialogOpen}
  title={dialog.title}
  message={dialog.message}
  confirmButtonText={dialog.confirmText}
  confirmButtonVariant="primary"
  disabled={actionInProgress}
  onconfirm={confirm}
  oncancel={() => (dialogOpen = false)}
/>

<style lang="scss">
  .detail-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-m);
    margin-block-start: var(--space-m);

    flex-wrap: wrap;

    h1 {
      margin: 0;
      font-size: var(--step-3);
      color: var(--color-ink);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: var(--space-s);
    }
  }

  // Services row (tags below header)
  .services-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
    margin-block-end: var(--space-l);
  }

  // Top grid for birth support layout (two cards side by side)
  .detail-grid-top {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-l);
    margin-block-end: var(--space-l);

    @media (max-width: 768px) {
      grid-template-columns: 1fr;
    }
  }

  // Info cards
  .info-card {
    background: var(--color-surface);
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-line);

    h2 {
      margin-block-start: 0;
      margin-block-end: var(--space-m);
      font-size: var(--step-1);
      color: var(--color-ink);
      font-weight: var(--font-weight-bold);
      display: flex;
      align-items: center;
      gap: var(--space-2xs);

      svg {
        flex-shrink: 0;
        color: var(--color-primary);
      }
    }

    &.full-width {
      margin-block-end: var(--space-l);
    }
  }

  // Info grid (for key-value pairs)
  .info-grid {
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
    gap: var(--space-xs) var(--space-m);
    align-items: baseline;

    dt {
      font-weight: var(--font-weight-semibold);
      color: var(--color-ink-soft);
      font-size: var(--step--1);
    }

    dd {
      margin: 0;
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--color-ink);
      font-size: var(--step-0);
    }
  }

  // Contact links
  .contact-link {
    color: var(--color-primary);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  // Due date (regular)
  .due-date {
    font-weight: var(--font-weight-semibold);
    color: var(--color-primary);
  }

  // Prominent due date for birth support
  .due-date-prominent {
    font-weight: var(--font-weight-bold);
    color: var(--color-primary);
    font-size: var(--step-2);
  }

  // Birth location
  .birth-location {
    font-weight: var(--font-weight-semibold);
    color: var(--color-ink);
  }

  // Birth details card (special styling)
  .birth-details-card {
    background: var(--color-primary-soft);
    border-color: var(--color-primary);

    h2 {
      display: flex;
      align-items: center;
      gap: var(--space-2xs);

      svg {
        flex-shrink: 0;
        color: var(--color-primary);
      }
    }
  }

  // Insurance list
  .insurance-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);

    li {
      color: var(--color-ink);
      font-size: var(--step-0);
      padding-inline-start: var(--space-m);
      position: relative;

      &::before {
        content: '•';
        position: absolute;
        left: 0;
        color: var(--color-primary);
        font-weight: var(--font-weight-bold);
      }
    }
  }

  // Client notes
  .client-notes {
    margin: 0;
    max-width: 70ch;
    color: var(--color-ink);
    font-size: var(--step-0);
    line-height: 1.6;
    white-space: pre-wrap;
  }

  .no-info {
    margin: 0;
    color: var(--color-ink-soft);
    font-size: var(--step-0);
  }

  // Loading and error states.
  p.loading {
    text-align: center;
    color: var(--color-ink-soft);
    padding: var(--space-l);
  }

  p.error {
    text-align: center;
    color: var(--color-error);
    padding: var(--space-l);
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
  }

  // Narrow screens: each label sits above its value.
  @media (max-width: 30rem) {
    .info-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;

      dd {
        margin-block-end: var(--space-xs);
      }
    }
  }

  // Responses table: Outreach, Offline Responses, Referral Outcomes
  .responses-table-wrapper {
    overflow-x: auto;
    container-type: inline-size;
  }

  .responses-table {
    inline-size: 100%;
    border-collapse: collapse;
    font-size: var(--step-0);

    th,
    td {
      padding: var(--space-xs) var(--space-s);
      text-align: start;
      vertical-align: top;
      border-block-end: 1px solid var(--color-line);
    }

    thead th {
      background: var(--color-sand);
      font-weight: var(--font-weight-semibold);
      font-size: var(--step--1);
      color: var(--color-ink);
    }

    tbody th {
      font-weight: var(--font-weight-semibold);
      color: var(--color-ink);

      :global(.tag) {
        margin-inline-start: var(--space-2xs);
      }
    }

    .response-line {
      display: block;
    }

    .secondary {
      color: var(--color-ink-soft);
      font-size: var(--step--1);
    }
  }

  // Narrow container: each row becomes a card with labelled cells.
  @container (width < 36rem) {
    .responses-table {
      thead {
        display: none;
      }

      tr,
      th,
      td {
        display: block;
      }

      tr {
        border-block-end: 1px solid var(--color-line);
        padding-block: var(--space-xs);
      }

      th,
      td {
        border: 0;
        padding-block: var(--space-3xs);
      }

      td::before {
        content: attr(data-label);
        display: block;
        font-weight: var(--font-weight-semibold);
        font-size: var(--step--1);
        color: var(--color-ink-soft);
      }
    }
  }
</style>
