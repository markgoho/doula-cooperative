<script lang="ts">
  import { resolve } from '$app/paths';
  import type { MembershipApi } from '../api/membership-api';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import { FACEBOOK_GROUP_URL } from '../constants/urls';
  import type { MemberStore } from '../members/member-store.svelte';
  import type { Session } from '../session/session';
  import { ensureUniqueSlug, generateSlug } from '../utils/slug-generator';
  import { formatLongDate } from './format-long-date';

  const CANCEL_NOTICE =
    'Membership cancellation scheduled. You will remain an active member until your current billing period ends.';

  let {
    member,
    api,
    session,
    onSignedOut,
    onOpenProfileWizard,
  }: {
    member: MemberStore;
    api: MembershipApi;
    session: Session;
    /** Called after a successful sign out (go to sign-in). */
    onSignedOut: () => void;
    /** Called once the member has a slug (go to the profile creation wizard). */
    onOpenProfileWizard: () => void | Promise<void>;
  } = $props();

  const user = $derived(member.user);
  const userDocument = $derived(member.value);

  // The name prompt and the profile creation banner are mutually exclusive:
  // the name prompt comes first; once the member sets their name, the banner
  // takes its place.
  const showCreateProfileBanner = $derived(
    !!userDocument?.membershipActive && !userDocument.slug && !!userDocument.name,
  );
  const showWelcomeNamePrompt = $derived(
    !!userDocument?.membershipActive && !userDocument.slug && !userDocument.name,
  );

  const userDisplayName = $derived(user?.displayName ?? user?.email ?? 'User');
  const newsletterSubscribed = $derived(userDocument?.newsletterSubscribed ?? false);
  // Referral Notifications are on unless the member turned them off.
  const referralNotificationsEnabled = $derived(
    userDocument?.referralNotificationsEnabled !== false,
  );
  const isRefunded = $derived(userDocument?.subscriptionStatus === 'refunded');
  const isCanceled = $derived(userDocument?.subscriptionStatus === 'canceled');
  const canCancelMembership = $derived(
    !!userDocument?.membershipActive &&
      userDocument.stripeCustomerId !== undefined &&
      userDocument.stripeSubscriptionId !== undefined &&
      userDocument.subscriptionStatus !== 'canceled' &&
      userDocument.subscriptionStatus !== 'refunded',
  );
  // The server decides (Referral Portal v2 switch, Admin preview, active
  // membership); the app never reads the switch itself.
  const canViewReferrals = $derived(userDocument?.referralPortalAvailable === true);

  let createProfileInProgress = $state(false);
  let createProfileError = $state<string>();
  let newsletterUpdateInProgress = $state(false);
  let newsletterUpdateError = $state<string>();
  let referralNotificationsUpdateInProgress = $state(false);
  let referralNotificationsUpdateError = $state<string>();
  let nameInput = $state('');
  let nameUpdateInProgress = $state(false);
  let nameUpdateError = $state<string>();
  let cancelInProgress = $state(false);
  let cancelError = $state<string>();
  let cancelDialogOpen = $state(false);

  let pendingUnownedMatch = $state<{ slug: string; title: string }>();
  let linkRequestDialogOpen = $state(false);
  let linkRequestInProgress = $state(false);
  let linkRequestSent = $state(false);

  const linkRequestDialogMessage = $derived(
    pendingUnownedMatch
      ? `We found an existing profile that matches your name: "${pendingUnownedMatch.title}". Is this you? If so, we'll ask an admin to link it to your account instead of creating a new one.`
      : '',
  );

  function messageOf(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }

  async function onUpdateNewsletterPreference(isSubscribed: boolean) {
    newsletterUpdateInProgress = true;
    newsletterUpdateError = undefined;
    try {
      await api.updateNewsletterPreference(isSubscribed);
      member.reload();
    } catch (error) {
      console.error('Error updating newsletter preference:', error);
      newsletterUpdateError = messageOf(
        error,
        'Failed to update newsletter preference. Please try again.',
      );
    } finally {
      newsletterUpdateInProgress = false;
    }
  }

  async function onUpdateReferralNotifications(toggle: HTMLInputElement) {
    referralNotificationsUpdateInProgress = true;
    referralNotificationsUpdateError = undefined;
    try {
      await api.updateReferralNotifications(toggle.checked);
      member.reload();
    } catch (error) {
      // `checked` only re-renders when the saved value changes, so put the box
      // back to the saved state by hand.
      toggle.checked = referralNotificationsEnabled;
      referralNotificationsUpdateError = messageOf(
        error,
        'Unable to update referral emails. Please try again.',
      );
    } finally {
      referralNotificationsUpdateInProgress = false;
    }
  }

  /** Resolve a unique slug from the base slug, set it, then open the profile wizard. */
  async function createProfileWithSlug(baseSlug: string): Promise<void> {
    let uniqueSlug: string;
    try {
      uniqueSlug = await ensureUniqueSlug(baseSlug, (slug) => api.checkSlugExists(slug));
    } catch (error) {
      console.error('Slug generation failed:', error);
      throw new Error(
        'Unable to generate a unique profile URL. Please try again or contact support.',
        { cause: error },
      );
    }

    try {
      await api.updateMemberSlug(uniqueSlug);
    } catch (error) {
      console.error('Failed to save profile slug:', error);
      throw error;
    }
    member.reload();

    await onOpenProfileWizard();
  }

  async function onCreateProfile() {
    createProfileInProgress = true;
    createProfileError = undefined;
    try {
      if (userDocument?.slug) {
        await onOpenProfileWizard();
        return;
      }
      if (!userDocument?.name) {
        throw new Error('Name is required to create profile');
      }

      const baseSlug = generateSlug(userDocument.name);
      const { unownedMatch } = await api.checkSlugAvailability(baseSlug);
      if (unownedMatch) {
        pendingUnownedMatch = unownedMatch;
        linkRequestDialogOpen = true;
        return;
      }

      await createProfileWithSlug(baseSlug);
    } catch (error) {
      console.error('Error creating profile:', error);
      createProfileError = messageOf(error, 'Failed to create profile. Please try again.');
    } finally {
      createProfileInProgress = false;
    }
  }

  async function onDeclineLinkRequest() {
    linkRequestDialogOpen = false;
    const match = pendingUnownedMatch;
    pendingUnownedMatch = undefined;
    if (!match) return;

    createProfileInProgress = true;
    createProfileError = undefined;
    try {
      await createProfileWithSlug(match.slug);
    } catch (error) {
      console.error('Error creating profile:', error);
      createProfileError = messageOf(error, 'Failed to create profile. Please try again.');
    } finally {
      createProfileInProgress = false;
    }
  }

  async function onConfirmLinkRequest() {
    const match = pendingUnownedMatch;
    if (!match) return;

    linkRequestInProgress = true;
    createProfileError = undefined;
    try {
      await api.requestProfileLink(match.slug);
      linkRequestDialogOpen = false;
      linkRequestSent = true;
    } catch (error) {
      console.error('Error requesting profile link:', error);
      createProfileError = messageOf(error, 'Failed to request profile link. Please try again.');
    } finally {
      linkRequestInProgress = false;
    }
  }

  async function onSaveName() {
    const name = nameInput.trim();
    if (name.length === 0) return;

    nameUpdateInProgress = true;
    nameUpdateError = undefined;
    try {
      await api.updateMemberName(name);
      member.reload();
    } catch (error) {
      console.error('Error updating name:', error);
      nameUpdateError = messageOf(error, 'Failed to save your name. Please try again.');
    } finally {
      nameUpdateInProgress = false;
    }
  }

  async function onConfirmCancel() {
    cancelInProgress = true;
    cancelError = undefined;
    try {
      await api.cancelMembership();
      member.reload();
      cancelDialogOpen = false;
    } catch (error) {
      console.error('Error canceling membership:', error);
      cancelError = messageOf(error, 'Failed to cancel membership. Please try again.');
    } finally {
      cancelInProgress = false;
    }
  }

  async function onSignOut() {
    try {
      await session.signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
      return;
    }
    onSignedOut();
  }
</script>

{#if user}
  <div class="authenticated-view">
    {#if showCreateProfileBanner}
      <div class="create-profile-banner">
        <h3>Create Your Doula Profile</h3>
        {#if userDocument?.name}
          <p>Welcome, {userDocument.name}!</p>
        {/if}

        {#if linkRequestSent}
          <p class="success-message">
            We've asked an admin to link your existing profile to your account. You'll be notified
            once it's connected.
          </p>
        {:else}
          <p>
            You have an active membership. Create your public doula profile to appear in our
            directory and connect with families.
          </p>

          <button
            type="button"
            class="button"
            onclick={onCreateProfile}
            disabled={createProfileInProgress}
          >
            {#if createProfileInProgress}
              Setting up your profile...
            {:else}
              Create Profile
            {/if}
          </button>

          {#if createProfileError}
            <p class="error-message">{createProfileError}</p>
          {/if}
        {/if}
      </div>
    {/if}

    {#if showWelcomeNamePrompt}
      <div class="welcome-name-prompt">
        <h3>Welcome to the Rochester Doula Cooperative!</h3>
        <p>
          Thank you for joining! To get started with your membership, please enter your full name
          below.
        </p>
        <form
          class="name-form"
          novalidate
          onsubmit={(event) => {
            event.preventDefault();
            void onSaveName();
          }}
        >
          <label for="member-name">Full Name</label>
          <input
            id="member-name"
            type="text"
            bind:value={nameInput}
            name="name"
            placeholder="Enter your full name"
            required
            disabled={nameUpdateInProgress}
          />
          <button
            type="submit"
            class="button"
            disabled={nameUpdateInProgress || nameInput.trim().length === 0}
          >
            {#if nameUpdateInProgress}
              Saving...
            {:else}
              Save Name
            {/if}
          </button>
        </form>
        {#if nameUpdateError}
          <p class="error-message">{nameUpdateError}</p>
        {/if}
      </div>
    {/if}

    <div class="welcome-section">
      <h1 class="welcome-greeting">Welcome back, {userDisplayName}!</h1>

      {#if userDocument?.membershipActive}
        <span class="membership-badge">Active Member</span>
      {:else if isRefunded}
        <span class="membership-badge membership-badge--refunded">Membership Refunded</span>
      {/if}
    </div>

    {#if userDocument}
      <div class="membership-cards">
        <!-- Account Details Card -->
        <section class="membership-card card-1" aria-labelledby="account-heading">
          <h2 id="account-heading" class="section-heading">Your Account Details</h2>
          <dl class="details-list">
            {#if userDocument.name}
              <dt>Full Name</dt>
              <dd>{userDocument.name}</dd>
            {/if}

            {#if userDocument.createdAt}
              <dt>Account Created</dt>
              <dd>{formatLongDate(userDocument.createdAt)}</dd>
            {/if}

            {#if userDocument.subscriptionStart}
              <dt>Subscription Started</dt>
              <dd>{formatLongDate(userDocument.subscriptionStart)}</dd>
            {/if}

            <dt>Email</dt>
            <dd>
              {userDocument.email}
              <a href={resolve('/(app)/change-email')}>Change email address</a>
            </dd>

            <dt>Email Verified</dt>
            <dd>{user.emailVerified ? 'Yes' : 'No'}</dd>
          </dl>
        </section>

        <!-- Newsletter Preferences Card -->
        {#if !isRefunded}
          <section class="membership-card card-2" aria-labelledby="newsletter-heading">
            <h2 id="newsletter-heading" class="section-heading">Newsletter Preferences</h2>
            <div class="newsletter-content">
              <label class="toggle-switch">
                <input
                  type="checkbox"
                  checked={newsletterSubscribed}
                  onchange={() => onUpdateNewsletterPreference(!newsletterSubscribed)}
                  disabled={newsletterUpdateInProgress}
                />
                <span class="toggle-track" aria-hidden="true"></span>
                <span class="toggle-text">
                  {#if newsletterSubscribed}
                    Subscribed
                  {:else}
                    Not subscribed
                  {/if}
                </span>
              </label>
              {#if newsletterUpdateInProgress}
                <span class="update-status">Updating...</span>
              {/if}
              <p class="newsletter-description">
                Receive monthly updates about cooperative news, events, and resources for birth
                workers.
              </p>
              {#if newsletterUpdateError}
                <p class="error-message">{newsletterUpdateError}</p>
              {/if}
            </div>
          </section>
        {/if}

        <!-- Payment Information Card -->
        {#if userDocument.lastPayment || userDocument.nextPayment || userDocument.membershipExpiresAt}
          <section class="membership-card card-3" aria-labelledby="payment-heading">
            <h2 id="payment-heading" class="section-heading">Payment Information</h2>
            <dl class="details-list">
              {#if userDocument.lastPayment}
                <dt>Last Payment</dt>
                <dd>{formatLongDate(userDocument.lastPayment)}</dd>
              {/if}

              {#if userDocument.nextPayment}
                <dt>Next Payment</dt>
                <dd>{formatLongDate(userDocument.nextPayment)}</dd>
              {/if}

              {#if userDocument.membershipExpiresAt}
                <dt>Membership Expires</dt>
                <dd>{formatLongDate(userDocument.membershipExpiresAt)}</dd>
              {/if}
            </dl>

            {#if isCanceled}
              <p class="cancel-notice" role="status">{CANCEL_NOTICE}</p>
            {/if}

            {#if canCancelMembership}
              <div class="cancel-section">
                <button
                  type="button"
                  class="button button--danger"
                  onclick={() => (cancelDialogOpen = true)}
                  disabled={cancelInProgress}
                >
                  {#if cancelInProgress}
                    Canceling...
                  {:else}
                    Cancel Membership
                  {/if}
                </button>
                {#if cancelError}
                  <p class="error-message">{cancelError}</p>
                {/if}
              </div>
            {/if}
          </section>
        {/if}

        <!-- Member Community Card -->
        {#if userDocument.membershipActive}
          <section class="membership-card card-4" aria-labelledby="community-heading">
            <h2 id="community-heading" class="section-heading">Member Community</h2>
            <p class="community-description">
              Connect with your fellow cooperative members in our private Facebook group.
            </p>
            <!-- eslint-disable svelte/no-navigation-without-resolve -- external site -->
            <a
              href={FACEBOOK_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              class="community-link"
            >
              Join the Facebook Group
            </a>
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
          </section>
        {/if}

        <!-- Referrals Card -->
        {#if canViewReferrals}
          <section class="membership-card card-5" aria-labelledby="referrals-heading">
            <h2 id="referrals-heading" class="section-heading">Referrals</h2>
            <p class="community-description">
              View doula match requests submitted by families looking for support.
            </p>
            <a href={resolve('/(app)/referrals')} class="community-link">View Referrals</a>
            <div class="referral-notifications">
              <label class="toggle-switch">
                <input
                  type="checkbox"
                  role="switch"
                  checked={referralNotificationsEnabled}
                  onchange={(event) => onUpdateReferralNotifications(event.currentTarget)}
                  disabled={referralNotificationsUpdateInProgress}
                />
                <span class="toggle-track" aria-hidden="true"></span>
                <span class="toggle-text">Email me new referrals</span>
              </label>
              {#if referralNotificationsUpdateInProgress}
                <span class="update-status">Updating...</span>
              {/if}
              {#if referralNotificationsUpdateError}
                <p class="error-message" role="alert">{referralNotificationsUpdateError}</p>
              {/if}
            </div>
          </section>
        {/if}
      </div>
    {:else}
      <div class="loading-info">
        <p>Loading membership information...</p>
      </div>
    {/if}

    <div class="membership-actions">
      <button type="button" class="button button--secondary sign-out-button" onclick={onSignOut}>
        Sign Out
      </button>
    </div>
  </div>

  <ConfirmDialog
    open={cancelDialogOpen}
    title="Cancel Membership"
    message="Are you sure you want to cancel your membership? You will remain an active member until your current billing period ends. Your profile will be hidden and you will not be charged again."
    confirmButtonText="Cancel Membership"
    confirmButtonVariant="danger"
    disabled={cancelInProgress}
    onconfirm={onConfirmCancel}
    oncancel={() => (cancelDialogOpen = false)}
  />

  <!-- Escape only closes: declining (Cancel) goes on to create a new profile. -->
  <ConfirmDialog
    open={linkRequestDialogOpen}
    title="Is this your profile?"
    message={linkRequestDialogMessage}
    confirmButtonText="Yes, that's me"
    cancelButtonText="No, that's not me"
    disabled={linkRequestInProgress}
    onconfirm={onConfirmLinkRequest}
    oncancel={onDeclineLinkRequest}
    ondismiss={() => (linkRequestDialogOpen = false)}
  />
{/if}

<style lang="scss">
  // Membership page: one reading column of cards.

  .authenticated-view {
    display: grid;
    gap: var(--space-m);
    width: 100%;
    max-width: 46rem;
    margin-inline: auto;
  }

  // --- Welcome ---
  .welcome-section {
    display: grid;
    gap: var(--space-2xs);
    justify-items: start;
  }

  .welcome-greeting {
    margin-block-end: 0;
    font-size: var(--step-3);
    overflow-wrap: anywhere;
  }

  .membership-badge {
    display: inline-block;
    background: var(--color-primary-soft);
    color: var(--color-primary-strong);
    font-size: var(--step--2);
    font-weight: var(--font-weight-bold);
    padding: 0.3em 0.9em;
    border-radius: 999px;

    &--refunded {
      background: var(--color-sand);
      color: var(--color-ink);
    }
  }

  // --- Cards ---
  .membership-cards {
    display: grid;
    gap: var(--space-s);
    width: 100%;
  }

  .membership-card {
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    padding: var(--space-m);
  }

  .section-heading {
    font-size: var(--step-1);
    margin-block: 0 var(--space-s);
  }

  // --- Details ---
  .details-list {
    display: grid;
    gap: var(--space-3xs);
    margin: 0;

    @media (min-width: 30em) {
      grid-template-columns: minmax(10rem, auto) 1fr;
      gap: var(--space-xs) var(--space-m);
      align-items: baseline;
    }

    dt {
      font-size: var(--step--1);
      color: var(--color-ink-soft);
    }

    dd {
      font-size: var(--step-0);
      margin: 0 0 var(--space-xs);
      overflow-wrap: anywhere;

      @media (min-width: 30em) {
        margin: 0;
      }

      a {
        display: inline-block;
        margin-inline-start: var(--space-2xs);
        font-size: var(--step--1);
        color: var(--color-primary-strong);
        text-underline-offset: 0.18em;
      }
    }
  }

  // --- Newsletter and Referral Notification toggles ---
  .referral-notifications {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin-block-start: var(--space-s);
  }

  .newsletter-content {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }

  .toggle-switch {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    cursor: pointer;

    input[type='checkbox'] {
      position: absolute;
      opacity: 0;
      width: 0;
      height: 0;

      &:checked + .toggle-track {
        background: var(--color-primary);
        border-color: var(--color-primary);

        &::after {
          transform: translateX(1.25rem);
          background: var(--color-on-primary);
        }
      }

      &:focus-visible + .toggle-track {
        outline: 3px solid var(--color-focus);
        outline-offset: 2px;
      }

      &:disabled + .toggle-track {
        opacity: 0.5;
        cursor: not-allowed;
      }

      &:disabled ~ .toggle-text {
        cursor: not-allowed;
      }
    }
  }

  .toggle-track {
    position: relative;
    width: 2.875rem;
    height: 1.625rem;
    background: var(--color-surface);
    border: 1px solid var(--color-control-border);
    border-radius: 999px;
    transition: background 0.2s ease;
    flex-shrink: 0;

    &::after {
      content: '';
      position: absolute;
      top: 0.125rem;
      left: 0.125rem;
      width: 1.25rem;
      height: 1.25rem;
      background: var(--color-control-border);
      border-radius: 50%;
      transition: transform 0.2s ease;
    }
  }

  .toggle-text {
    font-size: var(--step-0);
  }

  .newsletter-description,
  .update-status {
    font-size: var(--step--1);
    color: var(--color-ink-soft);
    margin: 0;
  }

  // --- Community and referrals ---
  .community-description {
    margin-block: 0 var(--space-s);
  }

  .community-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.5rem;
    padding: 0.5em 1.1em;
    background: transparent;
    color: var(--color-primary-strong);
    border: 1px solid var(--color-primary);
    border-radius: 999px;
    font-size: var(--step--1);
    font-weight: var(--font-weight-bold);
    text-decoration: none;
    transition: background 0.2s ease;

    &:hover {
      background: var(--color-primary-soft);
    }
  }

  // --- Prompts above the cards ---
  .create-profile-banner,
  .welcome-name-prompt {
    display: grid;
    gap: var(--space-xs);
    justify-items: start;
    padding: var(--space-m);
    border-radius: var(--border-radius-md);
    // These open the page, so keep them off the header edge.
    margin-block-start: var(--space-m);
    background: var(--color-primary-soft);

    h3,
    p {
      margin: 0;
    }
  }

  .name-form {
    display: grid;
    gap: var(--space-2xs);
    justify-items: start;
    width: 100%;
    max-width: 28rem;

    label {
      font-size: var(--step--1);
      font-weight: var(--font-weight-bold);
    }

    input[type='text'] {
      width: 100%;
      min-height: 2.75rem;
      padding: 0.6em 0.85em;
      font-size: var(--step-0);
      color: var(--color-ink);
      background: var(--color-surface);
      border: 1px solid var(--color-control-border);
      border-radius: calc(var(--border-radius-md) - 2px);

      &:hover {
        border-color: var(--color-primary);
      }

      &:disabled {
        background: var(--color-sand);
        cursor: not-allowed;
      }
    }

    .button {
      margin-block-start: var(--space-2xs);
    }
  }

  // --- Messages ---
  .success-message,
  .error-message,
  .cancel-notice {
    margin: 0;
    padding: var(--space-xs) var(--space-s);
    border-radius: var(--border-radius-md);
    font-size: var(--step--1);
  }

  .success-message {
    background: var(--color-success-soft);
    color: var(--color-success);
  }

  .error-message {
    background: var(--color-error-soft);
    color: var(--color-error);
  }

  .cancel-notice {
    background: var(--color-warning-soft);
    margin-block-start: var(--space-s);
  }

  .cancel-section {
    display: grid;
    gap: var(--space-xs);
    justify-items: start;
    margin-block-start: var(--space-s);
    padding-block-start: var(--space-s);
    border-top: 1px solid var(--color-line);
  }

  // --- Actions ---
  .membership-actions {
    margin-block-start: var(--space-s);
  }

  .loading-info {
    color: var(--color-ink-soft);
  }

  @media (prefers-reduced-motion: reduce) {
    .toggle-track,
    .toggle-track::after,
    .community-link {
      transition: none;
    }
  }
</style>
