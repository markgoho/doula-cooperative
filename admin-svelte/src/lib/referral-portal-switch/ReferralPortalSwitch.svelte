<script lang="ts">
  import type { SettingsApi } from '../api/settings-api';
  import { createResource } from '../resource.svelte';

  /** Dashboard card with the Referral Portal v2 rollout switch. While off, only Admins can reach the member Referral Portal. */
  let { api }: { api: SettingsApi } = $props();

  const settings = createResource(() => api.getReferralPortalSettings());

  let isSaving = $state(false);
  let saveError = $state<string | undefined>(undefined);

  const isEnabled = $derived(settings.value?.v2Enabled ?? false);
  const updatedAt = $derived(settings.value?.updatedAt);

  // Matches Angular's `date: 'medium'` pipe, e.g. "Jun 1, 2026, 3:04:05 PM".
  const mediumDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium' });

  async function onToggle() {
    if (settings.value === undefined || isSaving) return;

    isSaving = true;
    saveError = undefined;
    try {
      settings.set(await api.updateReferralPortalSettings(!isEnabled));
    } catch (error) {
      console.error('Failed to update Referral Portal v2 switch', error);
      saveError = 'Could not save the switch. Please try again.';
    } finally {
      isSaving = false;
    }
  }
</script>

<section class="switch-card" aria-labelledby="referral-portal-switch-heading">
  <div class="switch-header">
    <h2 id="referral-portal-switch-heading">Referral Portal v2</h2>
    {#if settings.value !== undefined}
      <button
        type="button"
        role="switch"
        class="switch"
        aria-checked={isEnabled}
        aria-labelledby="referral-portal-switch-heading"
        disabled={isSaving}
        onclick={onToggle}
      >
        <span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>
        <span class="switch-state">{isEnabled ? 'On' : 'Off'}</span>
      </button>
    {/if}
  </div>

  <p class="card-description">
    While off, only Admins can open the member referral portal. Members see no referrals link.
  </p>

  {#if settings.loading}
    <p class="switch-meta" role="status">Loading switch...</p>
  {:else if settings.error}
    <p class="switch-error" role="alert">Could not load the switch. Refresh to try again.</p>
  {:else if updatedAt}
    <p class="switch-meta">Last updated {mediumDate.format(new Date(updatedAt))}</p>
  {:else}
    <p class="switch-meta">Never changed (off by default)</p>
  {/if}

  {#if saveError}
    <p class="switch-error" role="alert">{saveError}</p>
  {/if}
</section>

<style lang="scss">
  .switch-card {
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    height: 100%;
    padding: var(--space-s);
  }

  .switch-header {
    align-items: center;
    display: flex;
    gap: var(--space-xs);
    justify-content: space-between;

    h2 {
      color: var(--color-ink);
      font-size: var(--step-1);
      margin: 0;
    }
  }

  .card-description {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    line-height: 1.5;
    margin: 0;
  }

  .switch {
    align-items: center;
    background: none;
    border: 0;
    color: var(--color-ink);
    cursor: pointer;
    display: inline-flex;
    font: inherit;
    font-weight: var(--font-weight-semibold);
    gap: var(--space-2xs);
    padding: 0;

    &:disabled {
      cursor: progress;
      opacity: 0.6;
    }

    &:focus-visible .switch-track {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  .switch-track {
    background: var(--color-line-strong);
    border-radius: 999px;
    display: inline-block;
    height: 1.5rem;
    position: relative;
    transition: background-color 0.2s;
    width: 2.75rem;
  }

  .switch-thumb {
    background: var(--color-surface);
    border-radius: 50%;
    height: 1.125rem;
    inset-block-start: 0.1875rem;
    inset-inline-start: 0.1875rem;
    position: absolute;
    transition: transform 0.2s;
    width: 1.125rem;
  }

  .switch[aria-checked='true'] {
    .switch-track {
      background: var(--color-primary);
    }

    .switch-thumb {
      transform: translateX(1.25rem);
    }
  }

  .switch-meta {
    border-top: 1px solid var(--color-line);
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    margin: auto 0 0;
    padding-block-start: var(--space-xs);
  }

  .switch-error {
    color: var(--color-error);
    font-size: var(--step--1);
    margin: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .switch-track,
    .switch-thumb {
      transition: none;
    }
  }
</style>
