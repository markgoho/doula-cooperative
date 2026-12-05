<script lang="ts">
  import type { MessagesApi } from '../api/messages-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import Tag from '../components/Tag.svelte';
  import { formatDate } from '../match-requests/format-date';
  import { createResource } from '../resource.svelte';

  type ConfirmAction = 'mark-processed' | 'mark-pending';

  const DIALOGS: Record<
    ConfirmAction,
    { title: string; message: string; confirmText: string; wasSent: boolean }
  > = {
    'mark-processed': {
      title: 'Mark as Processed',
      message:
        'Are you sure you want to mark this message as processed? This indicates that the message has been handled.',
      confirmText: 'Mark as Processed',
      wasSent: true,
    },
    'mark-pending': {
      title: 'Mark as Pending',
      message:
        'Are you sure you want to mark this message as pending? This indicates that the message has not yet been handled.',
      confirmText: 'Mark as Pending',
      wasSent: false,
    },
  };

  let { api, id }: { api: MessagesApi; id: string } = $props();

  const detail = createResource(() => api.get(id));

  let dialogAction = $state<ConfirmAction>('mark-processed');
  let dialogOpen = $state(false);
  let actionInProgress = $state(false);
  let successMessage = $state<string>();
  let actionError = $state<string>();

  const dialog = $derived(DIALOGS[dialogAction]);

  function openDialog(action: ConfirmAction) {
    dialogAction = action;
    dialogOpen = true;
  }

  async function confirm() {
    const message = detail.value;
    if (!message) return;
    const { wasSent } = dialog;

    actionInProgress = true;
    successMessage = undefined;
    actionError = undefined;
    try {
      await api.updateStatus(message.id, wasSent);
      successMessage = `Message marked as ${wasSent ? 'processed' : 'pending'}`;
      detail.reload();
    } catch (error) {
      console.error('Error updating message status:', error);
      actionError = 'Failed to update message status.';
    } finally {
      actionInProgress = false;
      dialogOpen = false;
    }
  }
</script>

{#if detail.loading}
  <p class="loading">Loading message details...</p>
{:else if detail.error}
  <p class="error">Failed to load message details. Please try again.</p>
{:else if detail.value}
  {@const message = detail.value}
  <div class="detail-header">
    <h1>Message Details</h1>
    <div class="header-actions">
      <Tag
        label={message.sent ? 'Processed' : 'Pending'}
        color={message.sent ? 'default' : 'accent'}
      />
      {#if !message.sent}
        <button class="button" onclick={() => openDialog('mark-processed')}>
          Mark as Processed
        </button>
      {:else}
        <button class="button" onclick={() => openDialog('mark-pending')}>Mark as Pending</button>
      {/if}
    </div>
  </div>

  {#if successMessage}
    <AlertBanner variant="success">{successMessage}</AlertBanner>
  {/if}
  {#if actionError}
    <AlertBanner variant="error">{actionError}</AlertBanner>
  {/if}

  <section class="info-card">
    <h2>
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
      Contact Details
    </h2>
    <dl class="info-grid">
      <dt>Name</dt>
      <dd>{message.contactName}</dd>

      <dt>Email</dt>
      <dd>
        <a href="mailto:{message.email}" class="contact-link">{message.email}</a>
      </dd>

      <dt>Submitted</dt>
      <dd>{formatDate(message.submitted, 'dateTime')}</dd>

      <dt>reCAPTCHA Score</dt>
      <dd>{message.recaptchaScore ?? 'N/A'}</dd>
    </dl>
  </section>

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
          d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-96,85.15L52.57,64H203.43ZM98.71,128,40,181.81V74.19Zm11.84,10.85,12,11.05a8,8,0,0,0,10.82,0l12-11.05,58,53.15H52.57ZM157.29,128,216,74.18V181.82Z"
        ></path>
      </svg>
      Message
    </h2>
    <p class="message-content">{message.message}</p>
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
    margin-block: var(--space-m) var(--space-l);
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

  // Info cards
  .info-card {
    background: var(--color-surface);
    margin-block-end: var(--space-l);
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

  // Message content
  .message-content {
    margin: 0;
    max-width: 70ch;
    color: var(--color-ink);
    font-size: var(--step-0);
    line-height: 1.6;
    white-space: pre-wrap;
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
</style>
