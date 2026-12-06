<script lang="ts">
  // A Referral Outcome on a Referral: hired, not hired or not a fit, plus
  // clear. Each press saves right away. If a save fails, the last saved
  // Outcome comes back and an error explains what happened.
  //
  // By default it's your own, on a Referral you responded to. Given
  // `legacyDoula`, it's that not-yet-migrated doula's, which a Referral
  // Coordinator records since the doula has no portal account.
  //
  // Toggle buttons rather than radios: a radio group changes on arrow keys,
  // and each change here is a save.
  import type { ReferralsApi } from '../api/referrals-api';
  import type { LegacyOutcomeDoula } from './legacy-outcome-doula';
  import { OUTCOME_LABELS } from './referral.constants';
  import type { ReferralOutcome, ReferralOutcomeState } from './referral.types';

  let {
    api,
    referralId,
    outcome,
    legacyDoula,
    onSaved,
    class: className,
  }: {
    api: Pick<
      ReferralsApi,
      'setOutcome' | 'clearOutcome' | 'setLegacyOutcome' | 'clearLegacyOutcome'
    >;
    referralId: string;
    /** The saved Referral Outcome; undefined when none. */
    outcome?: ReferralOutcome;
    /** Record this doula's Outcome instead of your own. */
    legacyDoula?: LegacyOutcomeDoula;
    /** Called after each successful save, with the saved Outcome and hired badge. */
    onSaved: (state: ReferralOutcomeState) => void;
    /** Extra classes on the control's root, for the parent's layout. */
    class?: string;
  } = $props();

  // Gives each control its own hint id, since a Coordinator panel shows several.
  const uid = $props.id();
  const hintId = `outcome-hint-${uid}`;

  const options = (Object.keys(OUTCOME_LABELS) as ReferralOutcome[]).map((value) => ({
    value,
    label: OUTCOME_LABELS[value],
  }));

  /** What the control shows: the saved Outcome, or the one being saved. */
  let selected = $derived(outcome);
  let saving = $state(false);
  let status = $state('');
  let saveError = $state('');
  const optionButtons: HTMLButtonElement[] = [];

  const legend = $derived.by(() => {
    if (legacyDoula) return `Outcome for ${legacyDoula.name}`;
    return selected ? 'Your outcome' : 'Record outcome';
  });

  async function choose(next: ReferralOutcome): Promise<void> {
    if (saving || selected === next) return;
    const doula = legacyDoula;
    await save(next, () =>
      doula ? api.setLegacyOutcome(referralId, doula.id, next) : api.setOutcome(referralId, next),
    );
  }

  async function clear(): Promise<void> {
    if (saving || !selected) return;
    // The Clear button goes away once nothing is selected; keep focus in the control.
    optionButtons[0]?.focus();
    const doula = legacyDoula;
    await save(undefined, () =>
      doula ? api.clearLegacyOutcome(referralId, doula.id) : api.clearOutcome(referralId),
    );
  }

  async function save(
    next: ReferralOutcome | undefined,
    request: () => Promise<ReferralOutcomeState>,
  ): Promise<void> {
    const previous = selected;
    selected = next;
    saving = true;
    saveError = '';
    status = 'Saving…';
    try {
      const result = await request();
      status = next ? 'Saved' : 'Outcome cleared';
      onSaved(result);
    } catch (error: unknown) {
      selected = previous;
      status = '';
      saveError =
        error instanceof Error ? error.message : "Your outcome wasn't saved. Please try again.";
    } finally {
      saving = false;
    }
  }
</script>

<!-- The wrapper was the Angular component's :host. -->
<div class={['referral-outcome-control', className]}>
  <fieldset class="outcome" aria-busy={saving ? 'true' : undefined} aria-describedby={hintId}>
    <legend class:prompt={!selected}>{legend}</legend>

    <div class="options">
      {#each options as option, index (option.value)}
        <button
          bind:this={optionButtons[index]}
          type="button"
          class="option"
          aria-pressed={selected === option.value}
          onclick={() => choose(option.value)}
        >
          {option.label}
        </button>
      {/each}
      {#if selected}
        <button type="button" class="clear" onclick={clear}>Clear outcome</button>
      {/if}
    </div>

    <p class="status" role="status">{status}</p>

    {#if saveError}
      <p class="save-error" role="alert">{saveError}</p>
    {/if}

    <p id={hintId} class="hint">
      {#if legacyDoula}
        They aren't migrated yet, so you record it for them. It moves to them when they're linked.
        Other members only see "A member was hired", never who.
      {:else}
        Admins and the Referral Coordinator see your outcome. Other members only see "A member was
        hired", never who.
      {/if}
    </p>
  </fieldset>
</div>

<style lang="scss">
  .referral-outcome-control {
    display: block;
    margin-block-start: var(--space-m);
  }

  .outcome {
    border: 0;
    display: grid;
    gap: var(--space-2xs);
    margin: 0;
    min-inline-size: 0;
    padding: 0;
  }

  legend {
    font-size: var(--step-0);
    font-weight: 600;
    margin-block-end: var(--space-2xs);
    padding: 0;

    /* No Outcome yet: nudge toward recording one. */
    &.prompt {
      color: var(--color-clay);
    }
  }

  .options {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2xs);
  }

  .option,
  .clear {
    cursor: pointer;
    font: inherit;
    font-size: max(1rem, 1em);
    min-block-size: 2.75rem;

    &:focus-visible {
      outline: 3px solid var(--color-focus);
      outline-offset: 2px;
    }
  }

  .option {
    background: var(--color-surface);
    border: 1px solid var(--color-line-strong);
    border-radius: 999px;
    color: var(--color-ink);
    padding-inline: var(--space-s);

    &[aria-pressed='true'] {
      background: var(--color-primary);
      border-color: var(--color-primary);
      color: var(--color-on-primary);
    }
  }

  .clear {
    background: none;
    border: 0;
    color: var(--color-ink-soft);
    padding-inline: var(--space-2xs);
    text-decoration: underline;
  }

  .status,
  .hint {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    margin: 0;
  }

  .save-error {
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
    color: var(--color-error);
    margin: 0;
    padding: var(--space-2xs) var(--space-xs);
  }
</style>
