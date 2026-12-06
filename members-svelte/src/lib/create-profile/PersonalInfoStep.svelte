<script lang="ts">
  import { untrack } from 'svelte';
  import type { MembershipApi } from '../api/membership-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import type { MemberStore } from '../members/member-store.svelte';
  import { ensureUniqueSlug, generateSlug } from '../utils/slug-generator';
  import type { WizardState } from './wizard-state.svelte';
  import type { WizardStep } from './wizard-types';

  /** Why the name is invalid; only the first two have a message. */
  type TitleError = 'required' | 'slugCheckFailed' | 'unownedProfileFound';
  type UnownedMatch = { slug: string; title: string };

  const SLUG_CHECK_DELAY_MS = 500;

  let {
    member,
    membership,
    wizard,
    goToStep,
    onCancel,
  }: {
    member: MemberStore;
    membership: MembershipApi;
    wizard: WizardState;
    goToStep: (step: WizardStep) => void;
    /** Leaves the wizard (to /membership). */
    onCancel: () => void;
  } = $props();

  // Seeded once from the wizard, like Angular's form controls.
  const initial = untrack(() => ({ ...wizard.personalInfo, slug: wizard.resolvedSlug }));
  let title = $state(initial.title);
  let pronouns = $state(initial.pronouns);
  let credentials = $state(initial.credentials);
  let titleTouched = $state(false);

  let resolvedSlug = $state(initial.slug);
  let errorMessage = $state('');
  let unownedMatch = $state<UnownedMatch | undefined>(undefined);
  let dismissedMatchSlug = $state<string | undefined>(undefined);
  let linkRequestInProgress = $state(false);
  let linkRequestSent = $state(false);

  /** The name's validation status (Angular's VALID / INVALID / PENDING). */
  let status = $state<'valid' | 'invalid' | 'pending'>('valid');
  let titleError = $state<TitleError | undefined>(undefined);
  /** Bumped to re-run validation without a change to the name. */
  let revalidations = $state(0);

  // Validate the name on mount and on every change. The slug check waits
  // 500ms; a newer name cancels an older check.
  $effect(() => {
    void revalidations;
    const value = title;
    return untrack(() => validateTitle(value));
  });

  function validateTitle(value: string): (() => void) | undefined {
    if (value === '') {
      setStatus('invalid', 'required');
      return undefined;
    }

    const name = value.trim();
    if (!name) {
      setStatus('valid');
      return undefined;
    }

    const slug = generateSlug(name);
    if (slug === member.value?.slug) {
      resolvedSlug = slug;
      unownedMatch = undefined;
      setStatus('valid');
      return undefined;
    }

    setStatus('pending');
    let cancelled = false;
    const active = () => !cancelled;
    const timer = setTimeout(() => {
      resolveSlug(slug, active).then(
        (error) => {
          if (active()) setStatus(error ? 'invalid' : 'valid', error);
        },
        (error: unknown) => {
          if (!active()) return;
          console.error('Slug availability check failed:', error);
          setStatus('invalid', 'slugCheckFailed');
        },
      );
    }, SLUG_CHECK_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }

  function setStatus(next: 'valid' | 'invalid' | 'pending', error?: TitleError) {
    status = next;
    titleError = error;
  }

  /**
   * Resolve the base slug for a profile. If it matches an existing unowned
   * profile the member hasn't already dismissed, surface it instead of
   * silently deduplicating with a numeric suffix.
   *
   * Only offered when the member has no slug at all: by the time this step is
   * reached, the membership page has almost always already set `member.slug`,
   * and the link-request endpoint always rejects once a slug is set.
   */
  async function resolveSlug(slug: string, active: () => boolean): Promise<TitleError | undefined> {
    if (slug === dismissedMatchSlug) return deduplicateSlug(slug, active);

    const hasExistingSlug = member.value?.slug !== undefined;
    const { taken, unownedMatch: match } = await membership.checkSlugAvailability(slug);
    if (!active()) return undefined;

    if (match && !hasExistingSlug) {
      unownedMatch = match;
      resolvedSlug = '';
      return 'unownedProfileFound';
    }

    unownedMatch = undefined;
    if (!taken) {
      resolvedSlug = slug;
      return undefined;
    }
    return deduplicateSlug(slug, active);
  }

  async function deduplicateSlug(slug: string, active: () => boolean): Promise<undefined> {
    const resolved = await ensureUniqueSlug(slug, (s) => membership.checkSlugExists(s));
    if (active()) resolvedSlug = resolved;
    return undefined;
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (status === 'invalid') {
      titleTouched = true;
      return;
    }

    errorMessage = '';

    try {
      wizard.personalInfo = {
        title: title.trim(),
        pronouns: pronouns.trim(),
        credentials: credentials.trim(),
      };

      // If the slug changed from the member document's, save it
      const resolved = resolvedSlug;
      if (resolved && resolved !== member.value?.slug) {
        await membership.updateMemberSlug(resolved);
        member.reload();
      }

      wizard.resolvedSlug = resolved;
      wizard.completeStep('personal');
      goToStep('tags');
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Failed to save. Please try again.';
    }
  }

  async function onConfirmUnownedMatch() {
    const match = unownedMatch;
    if (!match) return;

    linkRequestInProgress = true;
    errorMessage = '';
    try {
      await membership.requestProfileLink(match.slug);
      linkRequestSent = true;
    } catch (error) {
      errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to request profile link. Please try again.';
    } finally {
      linkRequestInProgress = false;
    }
  }

  function onDeclineUnownedMatch() {
    const match = unownedMatch;
    if (!match) return;

    dismissedMatchSlug = match.slug;
    unownedMatch = undefined;
    revalidations++;
  }
</script>

<div class="wizard-step">
  <h2>Personal Information</h2>
  <p class="step-description">This is how you'll appear in our public doula directory.</p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  {#if linkRequestSent}
    <AlertBanner variant="success">
      We've asked an admin to link your existing profile to your account. You'll be notified once
      it's connected.
    </AlertBanner>
    <div class="form-actions">
      <button type="button" class="button button--secondary" onclick={onCancel}>
        Back to Membership
      </button>
    </div>
  {:else}
    <form class="profile-form" novalidate {onsubmit}>
      <div class="form-group">
        <label for="title" class="form__label">Name *</label>
        <input
          id="title"
          type="text"
          placeholder="Enter your full name"
          class="form__input"
          class:error={status === 'invalid' && titleTouched}
          bind:value={title}
          onblur={() => (titleTouched = true)}
        />
        {#if status === 'invalid' && titleTouched}
          <div class="form__error-message">
            {#if titleError === 'required'}
              <span>Name is required</span>
            {/if}
            {#if titleError === 'slugCheckFailed'}
              <span>Unable to check availability. Please try again.</span>
            {/if}
          </div>
        {/if}
        {#if status === 'pending'}
          <p class="form__help-text slug-checking">Checking availability...</p>
        {/if}
        {#if status === 'valid' && resolvedSlug}
          <p class="form__help-text slug-preview">
            &#10003; Your profile URL: doulacooperative.com/doulas/{resolvedSlug}
          </p>
        {/if}
        {#if unownedMatch}
          {@const match = unownedMatch}
          <div class="form__help-text unowned-match-prompt">
            <p>
              We found an existing profile that matches your name:
              <strong>{match.title}</strong> (doulacooperative.com/doulas/{match.slug}). Is this
              you?
            </p>
            <div class="unowned-match-actions">
              <button
                type="button"
                class="button button--secondary"
                onclick={onDeclineUnownedMatch}
                disabled={linkRequestInProgress}
              >
                No, that's not me
              </button>
              <button
                type="button"
                class="button button--primary"
                onclick={onConfirmUnownedMatch}
                disabled={linkRequestInProgress}
              >
                {#if linkRequestInProgress}
                  Requesting...
                {:else}
                  Yes, that's me
                {/if}
              </button>
            </div>
          </div>
        {/if}
      </div>

      <div class="form-group">
        <label for="pronouns" class="form__label">Pronouns (optional)</label>
        <input
          id="pronouns"
          type="text"
          placeholder="e.g., she/her, he/him, they/them"
          class="form__input"
          bind:value={pronouns}
        />
      </div>

      <div class="form-group">
        <label for="credentials" class="form__label">Credentials (optional)</label>
        <input
          id="credentials"
          type="text"
          placeholder="e.g., CD(DONA), CLC, IBCLC"
          class="form__input"
          bind:value={credentials}
        />
      </div>

      <div class="form-actions">
        <button type="button" class="button button--secondary" onclick={onCancel}>Cancel</button>
        <button type="submit" class="button button--primary" disabled={status !== 'valid'}>
          Next
        </button>
      </div>
    </form>
  {/if}
</div>

<style lang="scss">
  @use 'sass:meta';

  // Shared with the admin portal; edit portal-styles/_profile-form.scss.
  .wizard-step :global {
    @include meta.load-css('portal-styles/profile-form');
  }

  .wizard-step {
    display: block;
  }

  .step-description {
    color: var(--color-ink-soft);
    margin-block-end: var(--space-m);
  }

  .slug-checking {
    color: var(--color-ink-soft);
  }

  .slug-preview {
    color: var(--color-success);
    font-style: normal;
    font-weight: var(--font-weight-medium);
  }
</style>
