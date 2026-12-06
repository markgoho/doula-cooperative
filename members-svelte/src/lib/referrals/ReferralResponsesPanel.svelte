<script lang="ts">
  // Coordinator-only panel in the Referral pane: each member who sent
  // Outreach, when, and their Referral Outcome; then the Offline Responses,
  // with a doula autocomplete to add one and a delete button on the ones you
  // may delete. Shown only when the API includes the Coordinator view
  // (Referral Coordinators and Admins); the autocomplete, and the Outcome
  // control on doulas not yet migrated, only for Referral Coordinators.
  // Members' Outcomes stay read-only.
  import { untrack } from 'svelte';
  import type { ReferralsApi } from '../api/referrals-api';
  import { createResource } from '../resource.svelte';
  import { formatSentAt } from './format-sent-at';
  import { OUTCOME_LABELS } from './referral.constants';
  import type {
    OfflineResponseRow,
    ReferralCoordinatorView,
    ReferralDoula,
    ReferralDoulaKind,
  } from './referral.types';
  import ReferralOutcomeControl from './ReferralOutcomeControl.svelte';

  let {
    api,
    referralId,
    coordinator,
    onChanged,
  }: {
    api: Pick<
      ReferralsApi,
      | 'setOutcome'
      | 'clearOutcome'
      | 'setLegacyOutcome'
      | 'clearLegacyOutcome'
      | 'listReferralDoulas'
      | 'recordOfflineResponse'
      | 'deleteOfflineResponse'
    >;
    referralId: string;
    coordinator: ReferralCoordinatorView;
    /** Called after an Offline Response is added or deleted, or a legacy Outcome saved, so the pane can refresh. */
    onChanged: () => void;
  } = $props();

  /** Pill text per kind: Members need none; Legacy Memberships say they aren't migrated yet. */
  const KIND_PILLS: Record<ReferralDoulaKind, string> = {
    member: '',
    legacy: 'Not yet migrated',
  };

  /** Members list before Legacy Memberships. */
  const KIND_ORDER: Record<ReferralDoulaKind, number> = { member: 0, legacy: 1 };

  /** Options shown at once; past this, keep typing to narrow. */
  const MAX_RESULTS = 8;

  /** A doula's key in the picker: kind and id, since a uid and a legacy id could collide. */
  function doulaKey({ kind, id }: Pick<ReferralDoula, 'kind' | 'id'>): string {
    return `${kind}:${id}`;
  }

  interface DoulaOption {
    doula: ReferralDoula;
    key: string;
    kindLabel: string;
  }

  let offlineHeading = $state<HTMLElement>();

  /** Read on its own so a refreshed Coordinator view doesn't reload the doulas. */
  const canRecord = $derived(coordinator.canRecordOfflineResponses);

  const rows = $derived(
    coordinator.responses.map((response) => ({
      memberUid: response.memberUid,
      name: response.memberName || 'Name not set',
      sentAt: response.outreachSentAt,
      sentAtLabel: formatSentAt(response.outreachSentAt),
      outcome: response.outcome ? OUTCOME_LABELS[response.outcome] : 'No outcome yet',
      hasOutcome: response.outcome !== undefined,
    })),
  );

  const offlineRows = $derived(
    coordinator.offlineResponses.map((row) => ({
      row,
      key: doulaKey(row),
      name: row.displayName || 'Name not set',
      kind: KIND_PILLS[row.kind],
      // A doula not yet migrated has no portal account, so the Coordinator records their Outcome.
      legacyDoula:
        row.kind === 'legacy' && canRecord
          ? { id: row.id, name: row.displayName || 'this doula' }
          : undefined,
      recordedAt: row.recordedAt,
      recordedAtLabel: formatSentAt(row.recordedAt),
      recordedBy: row.recordedByName || 'a Referral Coordinator',
      outcome: offlineOutcome(row),
    })),
  );

  // Loads only for a Referral Coordinator (Angular's resource stayed idle otherwise),
  // and reloads only when that changes.
  const doulas = createResource(() =>
    canRecord ? untrack(() => api.listReferralDoulas()) : Promise.resolve(undefined),
  );

  /** The text in the "Find a doula" box. */
  let query = $state('');
  /** Key of the doula you chose; cleared when you edit the text. */
  let selectedKey = $state('');
  /** Whether the list of matches is open (it also needs matches to show). */
  let listOpen = $state(false);
  /** Index of the option the arrow keys are on, or -1. */
  let activeIndex = $state(-1);
  let chooseError = $state(false);
  let saving = $state(false);
  let status = $state('');
  let actionError = $state('');

  /**
   * Doulas you can still name whose name contains the search text, Members
   * first then Legacy Memberships, alphabetical within each. Empty until you
   * type. Leaves out doulas who already have an Offline Response, and Members
   * who sent Outreach (the API refuses both).
   */
  const matches = $derived.by<DoulaOption[]>(() => {
    const search = query.trim().toLocaleLowerCase();
    const available = doulas.value;
    if (!search || !available) return [];
    const taken = new Set([
      ...coordinator.offlineResponses.map((row) => doulaKey(row)),
      ...coordinator.responses.map((row) => doulaKey({ kind: 'member', id: row.memberUid })),
    ]);
    return available
      .filter(
        (doula) =>
          !taken.has(doulaKey(doula)) && doula.displayName.toLocaleLowerCase().includes(search),
      )
      .toSorted(
        (a, b) =>
          KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.displayName.localeCompare(b.displayName),
      )
      .map((doula) => ({ doula, key: doulaKey(doula), kindLabel: KIND_PILLS[doula.kind] }));
  });

  const options = $derived(matches.slice(0, MAX_RESULTS));

  /** The chosen doula, while it can still be named. */
  const selected = $derived(matches.find(({ key }) => key === selectedKey));

  const expanded = $derived(listOpen && options.length > 0);

  const activeId = $derived(expanded && activeIndex >= 0 ? optionId(activeIndex) : undefined);

  /** What the note under the search box says, if anything. */
  const resultsHint = $derived.by(() => {
    if (selected) return '';
    if (!query.trim()) return 'Type a name to find a doula.';
    const count = matches.length;
    if (count === 0) return 'No matching doulas';
    if (count > MAX_RESULTS) return `Keep typing to narrow ${count} matches`;
    return '';
  });

  const describedBy = $derived(
    [
      'offline-doula-note add-offline-hint',
      selected?.kindLabel ? 'offline-doula-kind' : '',
      chooseError ? 'offline-doula-error' : '',
    ]
      .filter(Boolean)
      .join(' '),
  );

  const keyActions: Record<string, () => boolean> = {
    ArrowDown: () => moveActive(1),
    ArrowUp: () => moveActive(-1),
    Enter: () => {
      const option = expanded ? options[activeIndex] : undefined;
      if (option) choose(option);
      return option !== undefined;
    },
    Escape: () => {
      const wasOpen = expanded;
      close();
      return wasOpen;
    },
  };

  function optionId(index: number): string {
    return `offline-doula-option-${index}`;
  }

  function onQuery(event: Event & { currentTarget: HTMLInputElement }): void {
    query = event.currentTarget.value;
    selectedKey = '';
    activeIndex = -1;
    listOpen = true;
  }

  /** Handles a key in the search box; a handled key doesn't also do its default. */
  function onKeydown(event: KeyboardEvent): void {
    const action = keyActions[event.key];
    if (action?.()) event.preventDefault();
  }

  function choose(option: DoulaOption): void {
    query = option.doula.displayName;
    selectedKey = option.key;
    chooseError = false;
    close();
  }

  function close(): void {
    listOpen = false;
    activeIndex = -1;
  }

  async function add(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (saving) return;
    const choice = selected;
    if (!choice) {
      chooseError = true;
      return;
    }

    await run(
      () => api.recordOfflineResponse(referralId, choice.doula),
      `Recorded an Offline Response for ${choice.doula.displayName}.`,
    );
    if (!actionError) {
      query = '';
      selectedKey = '';
    }
  }

  async function remove(row: OfflineResponseRow): Promise<void> {
    if (saving) return;
    // The button goes away with the row; keep focus in the panel.
    offlineHeading?.focus();
    await run(
      () => api.deleteOfflineResponse(referralId, row),
      `Deleted the Offline Response for ${row.displayName || 'this doula'}.`,
    );
  }

  /** Moves the active option by one, wrapping; opens the list first if it's closed. */
  function moveActive(step: number): boolean {
    listOpen = true;
    if (!expanded) return false;
    const count = options.length;
    const start = step > 0 ? -1 : count;
    const from = activeIndex < 0 ? start : activeIndex;
    activeIndex = (from + step + count) % count;
    return true;
  }

  async function run(request: () => Promise<unknown>, done: string): Promise<void> {
    saving = true;
    actionError = '';
    status = 'Saving…';
    try {
      await request();
      status = done;
      onChanged();
    } catch (error: unknown) {
      status = '';
      actionError =
        error instanceof Error ? error.message : 'Something went wrong. Please try again.';
    } finally {
      saving = false;
    }
  }

  function offlineOutcome(row: OfflineResponseRow): string {
    return row.outcome ? OUTCOME_LABELS[row.outcome] : 'No outcome yet';
  }
</script>

<!-- The wrapper was the Angular component's :host. -->
<div class="referral-responses-panel">
  <section class="responses" aria-labelledby="responses-heading">
    <h3 id="responses-heading">Responses</h3>
    <p class="hint">Only Referral Coordinators and Admins see who responded.</p>

    <h4>Outreach</h4>
    {#if rows.length === 0}
      <p class="empty">No one has responded yet</p>
    {:else}
      <!-- role="list": Safari drops list semantics when list-style is none. -->
      <ul role="list" aria-label="Members who sent Outreach">
        {#each rows as row (row.memberUid)}
          <li>
            <span class="name">{row.name}</span>
            <span class="when">
              Reached out <time datetime={row.sentAt}>{row.sentAtLabel}</time>
            </span>
            <span class="outcome" class:none={!row.hasOutcome}>{row.outcome}</span>
          </li>
        {/each}
      </ul>
    {/if}

    <h4 id="offline-heading" bind:this={offlineHeading} tabindex="-1">Offline Responses</h4>
    {#if offlineRows.length === 0}
      <p class="empty">No Offline Responses recorded</p>
    {:else}
      <ul role="list" aria-labelledby="offline-heading">
        {#each offlineRows as item (item.key)}
          <li>
            <span class="name">{item.name}</span>
            {#if item.kind}
              <span class="kind">{item.kind}</span>
            {/if}
            <span class="when">
              Recorded <time datetime={item.recordedAt}>{item.recordedAtLabel}</time> by
              {item.recordedBy}
            </span>
            {#if !item.legacyDoula}
              <span class="outcome">{item.outcome}</span>
            {/if}
            {#if item.row.canDelete}
              <button
                type="button"
                class="button button--secondary button-small delete"
                aria-label={'Delete Offline Response for ' + item.name}
                onclick={() => remove(item.row)}
              >
                Delete
              </button>
            {/if}
            {#if item.legacyDoula}
              <ReferralOutcomeControl
                class="row-outcome"
                {api}
                {referralId}
                outcome={item.row.outcome}
                legacyDoula={item.legacyDoula}
                onSaved={() => onChanged()}
              />
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    {#if coordinator.canRecordOfflineResponses}
      <form class="add" aria-labelledby="add-offline-heading" onsubmit={add}>
        <h5 id="add-offline-heading">Add an Offline Response</h5>
        <p id="add-offline-hint" class="hint">
          Record that a doula responded outside the portal, such as on Facebook. It counts as a
          response and lets a member record an outcome. It doesn't record a hire.
        </p>

        {#if doulas.loading}
          <p class="empty" role="status">Loading doulas...</p>
        {:else if doulas.error}
          <p class="action-error" role="alert">{(doulas.error as Error).message}</p>
        {:else}
          <div class="field">
            <label for="offline-doula">Find a doula</label>
            <div class="combo">
              <input
                id="offline-doula"
                class="form__input"
                type="text"
                role="combobox"
                autocomplete="off"
                autocorrect="off"
                spellcheck="false"
                aria-autocomplete="list"
                aria-controls="offline-doula-options"
                aria-expanded={expanded}
                aria-activedescendant={activeId}
                aria-invalid={chooseError ? 'true' : undefined}
                aria-describedby={describedBy}
                value={query}
                oninput={onQuery}
                onkeydown={onKeydown}
                onblur={close}
              />
              {#if selected?.kindLabel}
                <span id="offline-doula-kind" class="kind chosen">{selected.kindLabel}</span>
              {/if}
              <ul
                id="offline-doula-options"
                class="listbox"
                role="listbox"
                aria-label="Matching doulas"
                hidden={!expanded}
              >
                {#each options as option, i (option.key)}
                  <!-- Keyboard users choose from the input (aria-activedescendant), so options
                       take only pointer events. mousedown keeps focus in the input, so blur does
                       not close the list first. -->
                  <!-- svelte-ignore a11y_click_events_have_key_events -->
                  <li
                    role="option"
                    id={optionId(i)}
                    aria-selected={i === activeIndex}
                    class:active={i === activeIndex}
                    onmousedown={(event) => event.preventDefault()}
                    onclick={() => choose(option)}
                  >
                    <span class="name">{option.doula.displayName}</span>
                    {#if option.kindLabel}
                      <span class="kind">{option.kindLabel}</span>
                    {/if}
                  </li>
                {/each}
              </ul>
            </div>
            <p id="offline-doula-note" class="hint" aria-live="polite">{resultsHint}</p>
            {#if chooseError}
              <p id="offline-doula-error" class="field-error" role="alert">Choose a doula</p>
            {/if}
          </div>
          <button
            class="button button-small"
            type="submit"
            aria-disabled={saving ? 'true' : undefined}
          >
            Add Offline Response
          </button>
        {/if}
      </form>
    {/if}

    <p class="status" role="status">{status}</p>
    {#if actionError}
      <p class="action-error" role="alert">{actionError}</p>
    {/if}
  </section>
</div>

<style lang="scss">
  .referral-responses-panel {
    display: block;
    margin-block-start: var(--space-m);
  }

  .responses {
    border-block-start: 1px solid var(--color-line);
    padding-block-start: var(--space-s);
  }

  h3 {
    font-size: var(--step-0);
    margin: 0;
  }

  h4 {
    color: var(--color-ink-soft);
    font-size: var(--step--2);
    letter-spacing: 0.04em;
    margin: var(--space-s) 0 var(--space-2xs);
    text-transform: uppercase;
  }

  .hint,
  .empty {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    margin: 0;
  }

  ul {
    display: grid;
    gap: var(--space-2xs);
    list-style: none;
    margin: 0;
    padding: 0;
  }

  li {
    align-items: baseline;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3xs) var(--space-s);
  }

  .name {
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .when {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
  }

  .outcome {
    font-size: var(--step--1);
    margin-inline-start: auto;

    &.none {
      color: var(--color-ink-soft);
    }
  }

  h4[tabindex='-1']:focus {
    outline: none;
  }

  /* Only Legacy Memberships get a pill ("Not yet migrated"); no pill means a Member. */
  .kind {
    background: var(--color-sand);
    border-radius: 999px;
    font-size: var(--step--2);
    padding: 0.15em 0.6em;
    white-space: nowrap;
  }

  /* A not-yet-migrated doula's Outcome control takes its own line under the row. */
  li > :global(.row-outcome) {
    flex-basis: 100%;
    margin-block: var(--space-3xs) var(--space-xs);
  }

  /* Delete sits at the row's end, like the Outcome on Outreach rows. */
  .when + .delete {
    margin-inline-start: auto;
  }

  .add {
    border-block-start: 1px solid var(--color-line);
    display: grid;
    gap: var(--space-xs);
    margin-block-start: var(--space-s);
    padding-block-start: var(--space-s);

    button {
      justify-self: start;
    }
  }

  h5 {
    font-size: var(--step--1);
    margin: 0;
  }

  .field {
    display: grid;
    gap: var(--space-3xs);

    label {
      font-size: var(--step--1);
      font-weight: 600;
    }
  }

  /* The autocomplete: input, the chosen doula's pill inside its end, matches below. */
  .combo {
    position: relative;

    .form__input {
      inline-size: 100%;
    }

    /* Room for the pill so a long name doesn't run under it. */
    &:has(.chosen) .form__input {
      padding-inline-end: 10em;
    }

    .form__input[aria-invalid='true'] {
      border-color: var(--color-error);
    }
  }

  .chosen {
    inset-block-start: 50%;
    inset-inline-end: var(--space-xs);
    pointer-events: none;
    position: absolute;
    transform: translateY(-50%);
  }

  .listbox {
    background: var(--color-surface);
    border: 1px solid var(--color-line-strong);
    border-radius: var(--border-radius-md);
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.08);
    gap: 0;
    inset-inline: 0;
    margin-block-start: var(--space-3xs);
    position: absolute;
    z-index: 10;

    &[hidden] {
      display: none;
    }

    li {
      align-items: center;
      cursor: pointer;
      flex-wrap: nowrap;
      justify-content: space-between;
      padding: var(--space-2xs) var(--space-xs);

      + li {
        border-block-start: 1px solid var(--color-line);
      }

      &:hover,
      &.active {
        background: var(--color-ground);
      }

      &.active {
        outline: 2px solid var(--color-focus);
        outline-offset: -2px;
      }
    }

    .name {
      font-weight: 400;
    }
  }

  .field-error {
    color: var(--color-error);
    font-size: var(--step--1);
    margin: 0;
  }

  .status {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    /* Stays rendered when empty so its live region announces the next change. */
    margin: var(--space-2xs) 0 0;
  }

  .action-error {
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
    color: var(--color-error);
    margin: var(--space-2xs) 0 0;
    padding: var(--space-2xs) var(--space-xs);
  }
</style>
