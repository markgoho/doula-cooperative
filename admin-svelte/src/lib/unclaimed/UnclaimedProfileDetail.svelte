<script lang="ts">
  import type { UnclaimedApi } from '../api/unclaimed-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import { createResource } from '../resource.svelte';
  import { formatDate } from './format-date';

  let {
    api,
    email,
    onDeleted,
    onEmailUpdated,
  }: {
    api: UnclaimedApi;
    email: string;
    /** Called after the profile is deleted (go back to the list). */
    onDeleted: () => void;
    /** Called with the new address after an email update (go to its page). */
    onEmailUpdated: (newEmail: string) => void;
  } = $props();

  // Reloads when `email` changes (e.g. after Update Email navigates to the new address).
  const profile = createResource(() => api.getUnclaimedProfile(email));

  let actionInProgress = $state(false);
  let deleteInProgress = $state(false);
  let draftInProgress = $state(false);
  let successMessage = $state<string>();
  let warningMessage = $state<string>();
  let actionError = $state<string>();

  let showUpdateEmailForm = $state(false);
  let updateEmailValue = $state('');
  let deleteDialogOpen = $state(false);
  let draftDialogOpen = $state(false);

  const deleteConfirmMessage = $derived(
    profile.value?.slug
      ? 'This will remove the unclaimed profile, unsubscribe from the newsletter, and permanently delete the public doula profile.'
      : 'This will remove the unclaimed profile and unsubscribe from the newsletter.',
  );

  async function confirmDelete(): Promise<void> {
    deleteInProgress = true;
    warningMessage = undefined;
    actionError = undefined;

    try {
      await api.deleteUnclaimedProfile(email);
      deleteDialogOpen = false;
      onDeleted();
    } catch (error) {
      console.error('Error deleting unclaimed profile:', error);
      actionError = 'Failed to delete profile.';
      deleteDialogOpen = false;
    } finally {
      deleteInProgress = false;
    }
  }

  async function updateEmail(): Promise<void> {
    const newEmail = updateEmailValue;
    actionInProgress = true;
    successMessage = undefined;
    warningMessage = undefined;
    actionError = undefined;

    try {
      await api.updateEmail(email, newEmail);
      successMessage = `Email updated to ${newEmail}`;
    } catch (error) {
      console.error('Error updating email:', error);
      actionError = 'Failed to update email.';
      return;
    } finally {
      actionInProgress = false;
    }
    onEmailUpdated(newEmail);
  }

  async function confirmDraft(): Promise<void> {
    draftInProgress = true;
    successMessage = undefined;
    warningMessage = undefined;
    actionError = undefined;

    try {
      const result = await api.draftUnclaimedProfile(email);
      profile.reload();
      successMessage = `Profile ${result.slug} was set to draft.`;
      if (result.warning !== undefined) warningMessage = result.warning;
    } catch (error) {
      console.error('Error drafting profile:', error);
      actionError = 'Failed to set profile to draft.';
    } finally {
      draftInProgress = false;
      draftDialogOpen = false;
    }
  }
</script>

<h1>Legacy Membership Details</h1>

{#if successMessage}
  <AlertBanner variant="success">{successMessage}</AlertBanner>
{/if}

{#if warningMessage}
  <AlertBanner variant="warning">{warningMessage}</AlertBanner>
{/if}

{#if actionError}
  <AlertBanner variant="error">{actionError}</AlertBanner>
{/if}

{#if profile.loading}
  <p class="loading">Loading details...</p>
{:else if profile.error !== undefined}
  <p class="error" role="alert">Failed to load unclaimed profile details. Please try again.</p>
{:else if profile.value}
  {@const details = profile.value}
  <section class="user-info-card">
    <h2>Legacy Membership Information</h2>
    <AlertBanner variant="info">
      This profile has not yet been claimed by the member. They will need to create an account with
      this email address to claim it.
    </AlertBanner>
    <dl class="info-grid">
      <dt>Name:</dt>
      <dd>{details.name}</dd>

      <dt>Email:</dt>
      <dd>
        {details.email}
        {#if showUpdateEmailForm}
          <div class="update-email-form">
            <label for="update-email">New Email Address</label>
            <input
              id="update-email"
              type="email"
              bind:value={updateEmailValue}
              placeholder="Enter new email address"
              disabled={actionInProgress}
            />
            <div class="update-email-actions">
              <button
                type="button"
                class="button"
                onclick={updateEmail}
                disabled={actionInProgress || updateEmailValue === ''}
              >
                {actionInProgress ? 'Processing...' : 'Confirm Update'}
              </button>
              <button
                type="button"
                class="button button--secondary"
                onclick={() => (showUpdateEmailForm = false)}
                disabled={actionInProgress}
              >
                Cancel
              </button>
            </div>
          </div>
        {:else}
          <button
            type="button"
            class="button button--secondary button-small"
            onclick={() => (showUpdateEmailForm = true)}
          >
            Update Email
          </button>
        {/if}
      </dd>

      <dt>Has Profile:</dt>
      <dd>
        {#if details.slug}
          <a
            href="https://doulacooperative.com/doulas/{details.slug}"
            target="_blank"
            rel="noopener noreferrer"
          >
            View Profile
          </a>
        {:else}
          <span class="status-badge">No</span>
        {/if}
      </dd>
    </dl>
  </section>

  <section class="subscription-card">
    <h2>Membership Details</h2>
    <dl class="info-grid">
      <dt>Subscription Start:</dt>
      <dd>{formatDate(details.subscriptionStart)}</dd>

      <dt>Last Payment:</dt>
      <dd>{formatDate(details.lastPayment)}</dd>

      <dt>Next Payment:</dt>
      <dd>{formatDate(details.nextPayment)}</dd>
    </dl>
  </section>

  {#if details.slug}
    <section class="subscription-card">
      <h2>Profile Actions</h2>
      <p>Hide the public doula profile without deleting this legacy membership record.</p>
      <button
        type="button"
        class="button button--secondary"
        disabled={draftInProgress}
        onclick={() => (draftDialogOpen = true)}
      >
        {#if draftInProgress}
          Processing...
        {:else}
          Set Profile to Draft
        {/if}
      </button>
    </section>
  {/if}

  <section class="danger-zone">
    <h2>Danger Zone</h2>
    <p class="warning-notice">Deleting this unclaimed profile will permanently:</p>
    <ul class="warning-notice">
      <li>Remove the unclaimed profile record from the database</li>
      <li>Unsubscribe the email from the newsletter</li>
      {#if details.slug}
        <li>Permanently delete the public doula profile document (cannot be reinstated)</li>
      {/if}
    </ul>
    <p class="warning-notice">This action cannot be undone.</p>
    <button
      type="button"
      class="button button--danger"
      disabled={deleteInProgress}
      onclick={() => (deleteDialogOpen = true)}
    >
      {#if deleteInProgress}
        Deleting...
      {:else}
        Delete Profile
      {/if}
    </button>
  </section>
{/if}

<ConfirmDialog
  open={deleteDialogOpen}
  title="Confirm Deletion"
  message={deleteConfirmMessage}
  confirmButtonText="Delete Profile"
  confirmButtonVariant="danger"
  disabled={deleteInProgress}
  onconfirm={confirmDelete}
  oncancel={() => (deleteDialogOpen = false)}
/>

<ConfirmDialog
  open={draftDialogOpen}
  title="Set Profile to Draft"
  message="This will hide the public doula profile from the website without deleting this legacy membership record."
  confirmButtonText="Set to Draft"
  disabled={draftInProgress}
  onconfirm={confirmDraft}
  oncancel={() => (draftDialogOpen = false)}
/>

<style lang="scss">
  section + section {
    margin-block-start: var(--space-m);
  }

  section > h2 {
    margin-block-start: 0;
  }

  .loading,
  .error {
    text-align: center;
    padding: var(--space-l);
    font-size: var(--step-1);
  }

  .error {
    color: var(--color-error);
  }

  .user-info-card,
  .subscription-card {
    background: var(--color-surface);
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-line);
  }

  // A lone action under a sentence, such as "Set Profile to Draft".
  .subscription-card > .button {
    margin-block-start: var(--space-s);
  }

  .info-grid {
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
    gap: var(--space-xs) var(--space-m);
    align-items: baseline;
    font-size: var(--step-0);

    dt {
      font-weight: var(--font-weight-semibold);
      color: var(--color-ink-soft);
    }

    dd {
      margin: 0;
      min-width: 0;
      overflow-wrap: anywhere;
      color: var(--color-ink);
    }
  }

  .status-badge {
    display: inline-block;
    padding: 0.3em 0.8em;
    border-radius: 999px;
    font-size: var(--step--1);
    font-weight: var(--font-weight-semibold);
    background: var(--color-sand);
    color: var(--color-ink);
  }

  .danger-zone {
    background: var(--color-surface);
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-error);

    h2 {
      color: var(--color-error);
      margin-block-start: 0;
    }

    // One plain statement of what deleting does; the red border and heading
    // already carry the warning.
    .warning-notice {
      margin-block: 0 var(--space-xs);
      font-size: var(--step--1);
      color: var(--color-ink);
    }

    ul.warning-notice {
      padding-inline-start: 1.25em;

      li {
        font-size: inherit;
      }
    }

    .button {
      margin-block-start: var(--space-xs);
    }
  }

  // Update Email: an inline form inside the Email value.
  .update-email-form {
    display: grid;
    justify-items: start;
    gap: var(--space-2xs);
    max-width: 32rem;
    margin-block-start: var(--space-s);

    label {
      font-weight: var(--font-weight-bold);
      font-size: var(--step--1);
      color: var(--color-ink);
    }

    input[type='email'] {
      width: 100%;
      min-height: 2.75rem;
      padding: 0.6em 0.85em;
      font-size: var(--step-0);
      line-height: 1.3;
      color: var(--color-ink);
      background-color: var(--color-surface);
      border: 1px solid var(--color-control-border);
      border-radius: calc(var(--border-radius-md) - 2px);

      &:hover {
        border-color: var(--color-primary);
      }

      &::placeholder {
        color: var(--color-ink-soft);
        opacity: 1;
      }

      &:disabled {
        background-color: var(--color-sand);
        color: var(--color-ink-soft);
        cursor: not-allowed;
      }
    }
  }

  .update-email-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
    margin-block-start: var(--space-3xs);

    .button {
      white-space: nowrap;
    }
  }

  // The Update Email button sits after the address on the same line.
  dd > .button-small {
    margin-inline-start: var(--space-2xs);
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
