<script lang="ts">
  import { resolve } from '$app/paths';
  import type { MembersApi } from '../api/members-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import type { UnlinkedProfile } from '../types/admin.types';
  import { formatMemberDate } from './format-member-date';
  import { createMemberDetail } from './member-detail.svelte';

  let {
    api,
    uid,
    onDeleted,
  }: {
    api: MembersApi;
    uid: string;
    /** Called after a successful clean slate delete (go back to the members list). */
    onDeleted: () => void;
  } = $props();

  const SLUG_FORMAT_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const REFUND_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
  const SEARCH_DEBOUNCE_MS = 300;

  type ConfirmAction =
    | 'activate'
    | 'cancel'
    | 'refund'
    | 'cleanSlate'
    | 'toggleDraft'
    | 'deleteDraftProfile'
    | 'linkProfile'
    | 'changeSlug';

  interface DialogConfig {
    title: string;
    message: string;
    confirmText: string;
    variant: 'primary' | 'danger';
  }

  const detail = createMemberDetail(
    () => api,
    () => uid,
  );

  const member = $derived(detail.member.error ? undefined : detail.member.value);
  const isTargetUserAdmin = $derived(member?.isAdmin ?? false);
  const isTargetUserReferralCoordinator = $derived(member?.isReferralCoordinator === true);
  const isRefundEligible = $derived.by(() => {
    if (member?.subscriptionStart === undefined) return false;
    return Date.now() - new Date(member.subscriptionStart).getTime() <= REFUND_WINDOW_MS;
  });

  const profile = $derived(detail.profile.value);
  const isProfileDraft = $derived(profile?.draft);

  // Starts as the member's email and resets to it when the member changes.
  let profileSearchTerm = $derived(member?.email?.toLowerCase() ?? '');
  let debouncedSearchTerm = $state('');
  $effect(() => {
    const term = profileSearchTerm;
    const timeoutId = setTimeout(() => (debouncedSearchTerm = term), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeoutId);
  });

  const filteredUnlinkedProfiles = $derived.by(() => {
    const profiles = detail.unlinkedProfiles.value;
    const searchTerm = debouncedSearchTerm.toLowerCase().trim();
    if (!profiles || searchTerm.length === 0) return [];
    return profiles.filter(
      (candidate) =>
        candidate.email.toLowerCase().includes(searchTerm) ||
        candidate.title.toLowerCase().includes(searchTerm) ||
        candidate.slug.toLowerCase().includes(searchTerm),
    );
  });

  let changeSlugFormOpen = $state(false);
  let newSlugValue = $state('');
  const trimmedNewSlug = $derived(newSlugValue.trim());
  const newSlugFormatValid = $derived(SLUG_FORMAT_PATTERN.test(newSlugValue));

  let dialogOpen = $state(false);
  let pendingAction = $state<ConfirmAction | undefined>(undefined);
  let pendingLinkSlug = $state<string | undefined>(undefined);
  let pendingNewSlug = $state<string | undefined>(undefined);
  let dialogConfig = $state<DialogConfig>({
    title: '',
    message: '',
    confirmText: 'Confirm',
    variant: 'primary',
  });

  function openDialog(action: ConfirmAction, config: DialogConfig) {
    pendingAction = action;
    dialogConfig = config;
    dialogOpen = true;
  }

  function showActivateConfirm() {
    openDialog('activate', {
      title: 'Confirm Activation',
      message: 'Are you sure you want to activate this membership?',
      confirmText: 'Activate',
      variant: 'primary',
    });
  }

  function showCancelConfirm() {
    openDialog('cancel', {
      title: 'Confirm Cancellation',
      message:
        'This will cancel the Stripe subscription at the end of the current billing period. The member will remain active until their membership expires. For legacy members without Stripe, membership will be deactivated immediately.',
      confirmText: 'Cancel Membership',
      variant: 'danger',
    });
  }

  function showRefundConfirm() {
    openDialog('refund', {
      title: 'Confirm Refund',
      message:
        'Are you sure you want to refund this membership? This will issue a Stripe refund, cancel the subscription, deactivate the membership, and hide the profile.',
      confirmText: 'Refund',
      variant: 'danger',
    });
  }

  function showCleanSlateConfirm() {
    openDialog('cleanSlate', {
      title: 'Confirm Clean Slate Delete',
      message:
        'This will completely remove the user from ALL systems: Stripe customer, MailerLite subscriber, Hugo profile, ImageKit profile image, Firestore document, and Firebase Auth. This is intended for testing cleanup. This action cannot be undone.',
      confirmText: 'Clean Slate Delete',
      variant: 'danger',
    });
  }

  const PUBLISH_CONFIRM: DialogConfig = {
    title: 'Confirm Publish',
    message:
      'This will publish the profile, making it visible on the public website after the next site build.',
    confirmText: 'Publish',
    variant: 'primary',
  };

  const UNPUBLISH_CONFIRM: DialogConfig = {
    title: 'Confirm Unpublish',
    message:
      'This will unpublish the profile, hiding it from the public website after the next site build.',
    confirmText: 'Unpublish',
    variant: 'danger',
  };

  function showToggleDraftConfirm() {
    openDialog('toggleDraft', isProfileDraft ? PUBLISH_CONFIRM : UNPUBLISH_CONFIRM);
  }

  function showDeleteDraftConfirm() {
    openDialog('deleteDraftProfile', {
      title: 'Confirm Delete Draft Profile',
      message:
        'This will permanently delete the draft profile and its image. The member will no longer have a profile, and you can then link an existing profile to this member. This action cannot be undone.',
      confirmText: 'Delete Draft Profile',
      variant: 'danger',
    });
  }

  function confirmLinkProfile(candidate: UnlinkedProfile) {
    pendingLinkSlug = candidate.slug;
    openDialog('linkProfile', {
      title: 'Confirm Link Profile',
      message: `Link profile "${candidate.title}" (${candidate.slug}) to this member? This action cannot be undone.`,
      confirmText: 'Link Profile',
      variant: 'primary',
    });
  }

  function showChangeSlugConfirm(event: SubmitEvent) {
    event.preventDefault();
    const newSlug = trimmedNewSlug;
    if (newSlug.length === 0 || !newSlugFormatValid) return;
    pendingNewSlug = newSlug;
    openDialog('changeSlug', {
      title: 'Confirm Change Slug',
      message: `Change this member's profile slug to "${newSlug}"? The profile will move to doulacooperative.com/doulas/${newSlug}.`,
      confirmText: 'Change Slug',
      variant: 'danger',
    });
  }

  async function linkPendingProfile() {
    const slug = pendingLinkSlug;
    if (slug === undefined) {
      detail.actionError = 'Failed to link profile.';
      return;
    }
    await detail.linkProfile(slug);
  }

  async function changePendingSlug() {
    const newSlug = pendingNewSlug;
    if (newSlug === undefined) {
      detail.actionError = 'Failed to change slug.';
      return;
    }
    if (await detail.changeSlug(newSlug)) {
      newSlugValue = '';
      changeSlugFormOpen = false;
    }
  }

  async function cleanSlateDelete() {
    if (await detail.cleanSlateDelete()) onDeleted();
  }

  const CONFIRM_ACTIONS: Record<ConfirmAction, () => Promise<unknown>> = {
    activate: () => detail.activateMembership(),
    cancel: () => detail.cancelMembership(),
    refund: () => detail.refundMembership(),
    cleanSlate: cleanSlateDelete,
    toggleDraft: () => detail.toggleProfileDraft(),
    deleteDraftProfile: () => detail.deleteDraftProfile(),
    linkProfile: linkPendingProfile,
    changeSlug: changePendingSlug,
  };

  function resetDialog() {
    dialogOpen = false;
    pendingAction = undefined;
    pendingLinkSlug = undefined;
    pendingNewSlug = undefined;
  }

  async function onConfirmDialog() {
    const action = pendingAction;
    try {
      if (action) await CONFIRM_ACTIONS[action]();
    } finally {
      resetDialog();
    }
  }

  function loadProfile() {
    if (member) detail.loadProfile(member);
  }

  function buttonLabel(label: string): string {
    return detail.actionInProgress ? 'Processing...' : label;
  }
</script>

<h1>Member Details</h1>

{#if detail.successMessage}
  <AlertBanner variant="success">{detail.successMessage}</AlertBanner>
{/if}

{#if detail.actionError}
  <AlertBanner variant="error">{detail.actionError}</AlertBanner>
{/if}

{#if detail.member.loading}
  <p class="loading">Loading details...</p>
{:else if detail.errorMessage}
  <p class="error" role="alert">{detail.errorMessage}</p>
{:else if member}
  <section class="user-info-card">
    <h2>Account Information</h2>
    <dl class="info-grid">
      <dt id="member-name-label">Name:</dt>
      <dd aria-labelledby="member-name-label">{member.name || '—'}</dd>

      <dt id="member-email-label">Email:</dt>
      <dd aria-labelledby="member-email-label">{member.email}</dd>

      <dt id="member-uid-label">UID:</dt>
      <dd class="monospace" aria-labelledby="member-uid-label">{member.uid}</dd>

      <dt id="member-created-label">Account Created:</dt>
      <dd aria-labelledby="member-created-label">
        {formatMemberDate(member.createdAt, 'dateTime')}
      </dd>

      <dt id="member-membership-label">Membership:</dt>
      <dd aria-labelledby="member-membership-label">
        <span class="status-badge" class:active={member.membershipActive}>
          {member.membershipActive ? 'Active' : 'Inactive'}
        </span>
      </dd>
    </dl>
  </section>

  <section class="subscription-card">
    <h2>Membership Details</h2>
    <dl class="info-grid">
      <dt>Subscription Start:</dt>
      <dd>
        {member.subscriptionStart ? formatMemberDate(member.subscriptionStart, 'date') : '—'}
      </dd>

      <dt>Membership Expires:</dt>
      <dd>
        {member.membershipExpiresAt ? formatMemberDate(member.membershipExpiresAt, 'date') : '—'}
      </dd>

      {#if member.stripeCustomerId}
        <dt>Stripe Customer ID:</dt>
        <dd class="monospace">{member.stripeCustomerId}</dd>

        <dt>Stripe Subscription ID:</dt>
        <dd class="monospace">{member.stripeSubscriptionId || '—'}</dd>

        <dt>Subscription Status:</dt>
        <dd>{member.subscriptionStatus || '—'}</dd>
      {/if}

      {#if member.subscriptionStatus === 'refunded'}
        <dt>Refunded At:</dt>
        <dd>{member.refundedAt ? formatMemberDate(member.refundedAt, 'dateTime') : '—'}</dd>

        {#if member.refundReason}
          <dt>Refund Reason:</dt>
          <dd>{member.refundReason}</dd>
        {/if}
      {/if}

      <dt>Has Profile:</dt>
      <dd>
        {#if member.profileCreatedAt}
          <a
            href={`https://doulacooperative.com/doulas/${member.slug}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View Profile
          </a>
        {:else}
          No
        {/if}
      </dd>

      {#if member.slug}
        <dt>Profile Slug:</dt>
        <dd>
          <span class="monospace">{member.slug}</span>
          <button
            type="button"
            class="button button-small"
            onclick={() => (changeSlugFormOpen = !changeSlugFormOpen)}
          >
            Rename Slug
          </button>
          {#if changeSlugFormOpen}
            <form onsubmit={showChangeSlugConfirm}>
              <label for="new-slug-input">New slug</label>
              <input
                id="new-slug-input"
                type="text"
                class="form__input"
                bind:value={newSlugValue}
                name="newSlug"
                placeholder="jane-doe"
              />
              {#if trimmedNewSlug.length > 0 && !newSlugFormatValid}
                <p class="error" role="alert">
                  Slug must be lowercase letters, numbers, and hyphens only (e.g., jane-doe).
                </p>
              {:else if trimmedNewSlug.length > 0}
                <p>
                  New URL:
                  <span class="monospace">doulacooperative.com/doulas/{trimmedNewSlug}</span>
                </p>
              {/if}
              <button
                type="submit"
                class="button button-small"
                disabled={detail.actionInProgress ||
                  trimmedNewSlug.length === 0 ||
                  !newSlugFormatValid}
              >
                {buttonLabel('Update Slug')}
              </button>
            </form>
          {/if}
        </dd>
      {/if}

      <dt>Profile Approval:</dt>
      <dd>
        {#if member.profileApprovedAt}
          Approved on {formatMemberDate(member.profileApprovedAt, 'dateTime')}
        {:else}
          Not approved
        {/if}
      </dd>
    </dl>

    <div class="actions">
      <h3>Membership Actions</h3>
      {#if member.stripeCustomerId}
        <p class="warning">
          ⚠️ This membership is managed by Stripe. Manual changes may conflict with Stripe
          subscription updates.
        </p>
      {/if}

      <div class="action-buttons">
        {#if member.membershipActive}
          <button
            type="button"
            class="button button--danger"
            onclick={showCancelConfirm}
            disabled={detail.actionInProgress}
          >
            {buttonLabel('Cancel Membership')}
          </button>
        {:else}
          <button
            type="button"
            class="button"
            onclick={showActivateConfirm}
            disabled={detail.actionInProgress}
          >
            {buttonLabel('Activate Membership')}
          </button>
        {/if}

        {#if member.stripeCustomerId && member.membershipActive && member.subscriptionStatus !== 'refunded'}
          {#if isRefundEligible}
            <button
              type="button"
              class="button button--danger"
              onclick={showRefundConfirm}
              disabled={detail.actionInProgress}
            >
              {buttonLabel('Refund Membership')}
            </button>
          {:else}
            <AlertBanner variant="info">
              Refund window has expired (30 days from subscription start).
            </AlertBanner>
          {/if}
        {/if}
      </div>
    </div>
  </section>

  <section class="subscription-card" aria-labelledby="referral-coordinator-heading">
    <h2 id="referral-coordinator-heading">Referral Coordinator</h2>
    <dl class="info-grid">
      <dt id="referral-coordinator-status-label">Referral Coordinator:</dt>
      <dd aria-labelledby="referral-coordinator-status-label">
        <span class="status-badge" class:active={isTargetUserReferralCoordinator}>
          {isTargetUserReferralCoordinator ? 'Yes' : 'No'}
        </span>
      </dd>
    </dl>
    <p>
      A Referral Coordinator previews the Referral Portal while it is off and sees every Referral.
      The change reaches the member the next time they sign in, or within an hour.
    </p>
    <div class="action-buttons">
      {#if isTargetUserReferralCoordinator}
        <button
          type="button"
          class="button button--danger"
          onclick={() => detail.setReferralCoordinator(false)}
          disabled={detail.actionInProgress}
        >
          {buttonLabel('Revoke Referral Coordinator')}
        </button>
      {:else}
        <button
          type="button"
          class="button"
          onclick={() => detail.setReferralCoordinator(true)}
          disabled={detail.actionInProgress}
        >
          {buttonLabel('Grant Referral Coordinator')}
        </button>
      {/if}
    </div>
  </section>

  {#if !member.slug}
    <section class="subscription-card">
      <h2>Link Existing Profile</h2>
      <p>Linking an existing profile will also approve this member to edit that profile.</p>

      {#if detail.unlinkedProfilesLoading}
        <p>Loading unlinked profiles...</p>
      {:else if detail.unlinkedProfilesErrorMessage}
        <p class="error" role="alert">{detail.unlinkedProfilesErrorMessage}</p>
        <button
          type="button"
          class="button"
          onclick={() => detail.unlinkedProfiles.reload()}
          disabled={detail.unlinkedProfilesLoading}
        >
          Retry
        </button>
      {:else if detail.unlinkedProfiles.value}
        {@const profiles = detail.unlinkedProfiles.value}
        {#if profiles.length > 0}
          <label for="profile-search">Search profiles</label>
          <input
            id="profile-search"
            type="search"
            value={profileSearchTerm}
            oninput={(event) => (profileSearchTerm = event.currentTarget.value)}
            placeholder="Search by name, email, or slug"
          />
          <p class="result-count">
            {filteredUnlinkedProfiles.length} of {profiles.length} profiles
          </p>

          {#if filteredUnlinkedProfiles.length > 0}
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Slug</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {#each filteredUnlinkedProfiles as candidate (candidate.slug)}
                    <tr>
                      <td>{candidate.title}</td>
                      <td>{candidate.email}</td>
                      <td class="monospace">{candidate.slug}</td>
                      <td>
                        <button
                          type="button"
                          class="button button-small"
                          onclick={() => confirmLinkProfile(candidate)}
                          disabled={detail.actionInProgress}
                        >
                          Link
                        </button>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {:else if debouncedSearchTerm.length > 0}
            <p>No profiles match your search.</p>
          {/if}
        {:else}
          <p>No unlinked profiles are available.</p>
        {/if}
      {/if}
    </section>
  {/if}

  {#if !isTargetUserAdmin}
    <section class="subscription-card danger-zone">
      <h2>Danger Zone</h2>
      <div class="actions">
        <h3>Clean Slate Delete</h3>
        <p class="warning">
          ⚠️ <strong>Warning:</strong> This removes the user from ALL systems: Stripe customer, MailerLite
          newsletter, Hugo profile, ImageKit profile image, Firestore document, and Firebase Auth. Intended
          for testing cleanup.
        </p>
        <div class="action-buttons">
          <button
            type="button"
            class="button button--danger"
            onclick={showCleanSlateConfirm}
            disabled={detail.actionInProgress}
          >
            {buttonLabel('Clean Slate Delete')}
          </button>
        </div>
      </div>
    </section>
  {:else}
    <section class="subscription-card">
      <h2>Admin Account</h2>
      <AlertBanner variant="info">
        This user has admin privileges. Admin accounts cannot be deleted. To delete this account,
        first remove their admin privileges.
      </AlertBanner>
    </section>
  {/if}

  {#if member.profileCreatedAt}
    <section class="subscription-card">
      <h2>Profile</h2>

      {#if !profile && !detail.profileErrorMessage}
        <button type="button" class="button" onclick={loadProfile} disabled={detail.profileLoading}>
          {detail.profileLoading ? 'Loading...' : 'Load Profile Status'}
        </button>
      {/if}

      {#if detail.profileErrorMessage}
        <p class="error">{detail.profileErrorMessage}</p>
        <button type="button" class="button" onclick={() => detail.profile.reload()}>Retry</button>
      {/if}

      {#if profile}
        <dl class="info-grid">
          <dt>Status:</dt>
          <dd>
            <span class="status-badge" class:active={!isProfileDraft}>
              {isProfileDraft ? 'Draft (Unpublished)' : 'Published'}
            </span>
          </dd>
        </dl>

        <div class="action-buttons">
          <a href={resolve('/(app)/members/[uid]/profile', { uid: member.uid })} class="button">
            View Profile
          </a>
          <a
            href={resolve('/(app)/members/[uid]/profile/edit', { uid: member.uid })}
            class="button"
          >
            Edit Profile
          </a>
          <button
            type="button"
            class="button"
            class:button--danger={!isProfileDraft}
            onclick={showToggleDraftConfirm}
            disabled={detail.actionInProgress}
          >
            {buttonLabel(isProfileDraft ? 'Publish Profile' : 'Unpublish Profile')}
          </button>

          {#if isProfileDraft}
            <button
              type="button"
              class="button button--danger"
              onclick={showDeleteDraftConfirm}
              disabled={detail.actionInProgress}
            >
              {buttonLabel('Delete Draft Profile')}
            </button>
          {/if}
        </div>
      {/if}
    </section>
  {/if}
{/if}

<ConfirmDialog
  open={dialogOpen}
  title={dialogConfig.title}
  message={dialogConfig.message}
  confirmButtonText={dialogConfig.confirmText}
  confirmButtonVariant={dialogConfig.variant}
  disabled={detail.actionInProgress}
  onconfirm={onConfirmDialog}
  oncancel={resetDialog}
/>

<style lang="scss">
  section + section {
    margin-block-start: var(--space-m);
  }

  section > h2 {
    margin-block-start: 0;
  }

  // Page-level states.
  p.loading,
  p.error {
    text-align: center;
    padding: var(--space-l);
    font-size: var(--step-1);
  }

  p.error {
    color: var(--color-error);
  }

  .user-info-card,
  .subscription-card {
    background: var(--color-surface);
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    border: 1px solid var(--color-line);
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

    dd.monospace {
      justify-self: start;
    }

    .monospace {
      font-family: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace;
      font-size: var(--step--1);
      background: var(--color-ground);
      padding: var(--space-3xs) var(--space-2xs);
      border-radius: var(--border-radius-md);
    }

    dd > .button-small {
      margin-inline-start: var(--space-2xs);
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

    &.active {
      background: var(--color-primary-soft);
      color: var(--color-primary-strong);
    }
  }

  // Rename-slug form inside the Profile Slug value.
  dd form {
    display: grid;
    justify-items: start;
    gap: var(--space-2xs);
    max-width: 32rem;
    margin-block-start: var(--space-s);

    label {
      font-size: var(--step--1);
      font-weight: var(--font-weight-bold);
    }

    p {
      margin: 0;
      font-size: var(--step--1);
    }

    .error {
      padding: 0;
      text-align: start;
      font-size: var(--step--1);
      color: var(--color-error);
    }
  }

  .actions h3 {
    margin-block-start: var(--space-m);
  }

  .warning {
    background: var(--color-sand);
    padding: var(--space-s);
    border-radius: var(--border-radius-md);
    margin-block: var(--space-s);
    font-size: var(--step--1);
  }

  .action-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    margin-block-start: var(--space-s);
  }

  // Link Existing Profile: search field and results table.
  label[for='profile-search'] {
    display: block;
    margin-block: var(--space-s) var(--space-3xs);
    font-size: var(--step--1);
    font-weight: var(--font-weight-bold);
  }

  input[type='search'] {
    width: 100%;
    max-width: 32rem;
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
  }

  .result-count {
    font-size: var(--step--1);
    color: var(--color-ink-soft);
    margin-block: var(--space-xs);
  }

  // The results table scrolls inside its card on narrow screens.
  .table-scroll {
    overflow-x: auto;
  }

  .table-scroll table {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      padding: var(--space-2xs) var(--space-s);
      text-align: left;
      border-block-end: 1px solid var(--color-line);
      font-size: var(--step--1);
      color: var(--color-ink);
    }

    thead {
      background: var(--color-sand);

      th {
        font-weight: var(--font-weight-bold);
      }
    }

    tbody tr:hover {
      background: color-mix(in oklch, var(--color-primary-soft) 50%, var(--color-surface));
    }

    td:last-child {
      width: 1%;
      white-space: nowrap;
    }
  }

  .danger-zone {
    border: 1px solid var(--color-error);

    h2 {
      color: var(--color-error);
    }

    // A plain statement, as on the unclaimed detail page; the red border and
    // heading already carry the warning.
    .warning {
      background: none;
      padding: 0;
      color: var(--color-ink);
    }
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
