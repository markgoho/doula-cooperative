<script lang="ts">
  // Right pane of the Referral inbox: the selected Referral.
  // Before your Outreach: request facts, where contact details will appear,
  // and the composer; never the requester's full name, email or phone. After
  // it: the revealed contact details with the sent time, then your Referral
  // Outcome. Everyone sees the hired badge once any member is hired; it never
  // closes the Referral to Outreach.
  import { tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { resolve } from '$app/paths';
  import type { ReferralsApi } from '../api/referrals-api';
  import { createResource } from '../resource.svelte';
  import { formatDaysOpen } from './format-days-open';
  import { formatDueDate } from './format-due-date';
  import { formatResponseCount } from './format-response-count';
  import { formatSentAt } from './format-sent-at';
  import { formatServices } from './format-services';
  import { MembershipRequiredError } from './membership-required-error';
  import type { ReferralDetailCache } from './referral-detail-cache.svelte';
  import type { ReferralListRefresh } from './referral-list-refresh.svelte';
  import { ReferralNotOpenError } from './referral-not-open-error';
  import { ReferralPortalDisabledError } from './referral-portal-disabled-error';
  import type { ComposedOutreach, ReferralOutcomeState } from './referral.types';
  import { getRelativeTime } from './referral.utilities';
  import ReferralOutcomeControl from './ReferralOutcomeControl.svelte';
  import ReferralOutreachComposer from './ReferralOutreachComposer.svelte';
  import ReferralResponsesPanel from './ReferralResponsesPanel.svelte';

  let {
    api,
    cache,
    listRefresh,
    id,
  }: {
    api: ReferralsApi;
    /** Page-scoped cache of Referral details; the pane renders from it. */
    cache: ReferralDetailCache;
    /** Asks the inbox list to reload after a change. */
    listRefresh: ReferralListRefresh;
    /** The Referral id, from the `[id]` route param. */
    id: string;
  } = $props();

  /** Fetches a fresh copy into the cache; the pane renders from the cache. */
  const referralResource = createResource(() => {
    const referralId = id;
    return untrack(() => cache.load(referralId));
  });

  /**
   * Your message, kept on screen when its emailed copy failed: the co-op
   * stores no message bodies, so this is your only chance to save it.
   * Kept per Referral for this visit.
   */
  let uncopiedById = $state<Record<string, { warning: string; message: string }>>({});
  const uncopiedOutreach = $derived(uncopiedById[id]);

  /** The selected Referral, shown at once when cached while a fresh copy loads. */
  const referral = $derived(cache.get(id));

  let contactHeading = $state<HTMLElement>();

  const isNotOpen = $derived(referralResource.error instanceof ReferralNotOpenError);

  /** The inbox page shows these states in place of both panes. */
  const isHandledByPage = $derived(
    referralResource.error instanceof ReferralPortalDisabledError ||
      referralResource.error instanceof MembershipRequiredError,
  );

  function formatArea(area: string, zipcode: string): string {
    if (area && zipcode) return `${area} (${zipcode})`;
    return area || zipcode || 'Not provided';
  }

  /**
   * Rendered in a block keyed by id: choosing another Referral recreates the
   * pane (fresh composer and controls, heading focus); an update to the same
   * Referral keeps it, and focus with it.
   */
  const view = $derived.by(() => {
    if (!referral) return undefined;
    const firstName = referral.firstName || 'The requester';
    return {
      referral,
      title: [referral.firstName, referral.area].filter(Boolean).join(' · ') || 'Referral',
      submitted: getRelativeTime(referral.submitted),
      daysOpen: formatDaysOpen(referral.submitted),
      responses: formatResponseCount(referral.responseCount),
      dueDate: formatDueDate(referral.estimatedDueDate) ?? 'Not provided',
      services: formatServices(referral.services) || 'Not provided',
      area: formatArea(referral.area, referral.zipcode),
      costOffset: referral.insurance.join(', ') || 'Not provided',
      contactHint: referral.isOpen
        ? `${firstName}'s full name, email, and phone appear after you send Outreach.`
        : 'This referral is past its 14 days, so Outreach is closed.',
      sentAt: referral.outreach ? formatSentAt(referral.outreach.sentAt) : '',
    };
  });

  /**
   * Move focus to the selected Referral so it is announced, and scrolled
   * into view when the panes stack on narrow screens.
   */
  const focusOnMount: Attachment<HTMLElement> = (element) => {
    element.focus();
  };

  /** Reveal the contact details in place and refresh the list row. */
  async function onOutreachSent({
    outreach,
    contact,
    copySent,
    warning,
    message,
  }: ComposedOutreach): Promise<void> {
    const current = referral;
    if (!current) return;
    if (!copySent) {
      const uncopied = {
        warning: warning ?? "We couldn't email you a copy of your Outreach.",
        message,
      };
      uncopiedById = { ...uncopiedById, [id]: uncopied };
    }
    const updated = {
      ...current,
      outreach,
      contact,
      // An Offline Response already counted you.
      responseCount: current.offlineResponse ? current.responseCount : current.responseCount + 1,
    };
    // The composer's sender no longer applies once Outreach is sent.
    delete updated.outreachSender;
    cache.set(id, updated);
    listRefresh.request();
    void refreshCoordinatorView();
    // The composer is gone; move focus to the revealed contact details.
    await tick();
    contactHeading?.focus();
  }

  /**
   * Keep the pane in step with a saved Referral Outcome without reloading it
   * (a reload would replace the control and drop focus), and refresh the list row.
   */
  function onOutcomeSaved(state: ReferralOutcomeState): void {
    const current = referral;
    if (!current) return;
    const updated = { ...current };
    // The saved state replaces your Outcome entirely; a cleared one has neither field.
    delete updated.outcome;
    delete updated.outcomeUpdatedAt;
    cache.set(id, { ...updated, ...state });
    listRefresh.request();
    void refreshCoordinatorView();
  }

  /** An Offline Response or a legacy Outcome changed: refresh the panel, the count, the badge and the list row. */
  function onOfflineResponsesChanged(): void {
    listRefresh.request();
    void refreshCoordinatorView();
  }

  /**
   * A Coordinator's own Outreach, Outcome or Offline Responses also appear in
   * her Responses panel. Re-fetch in the background and swap in only that
   * block, the count and the hired badge (a Coordinator may record a hire for
   * a doula not yet migrated), so the pane is not replaced and focus stays put. On
   * failure the panel keeps its last state; it refreshes on the next open.
   */
  async function refreshCoordinatorView(): Promise<void> {
    if (!referral?.coordinator) return;
    const referralId = id;
    try {
      const { coordinator, responseCount, hiredBadge } = await api.getReferral(referralId);
      const current = cache.get(referralId);
      if (!coordinator || !current) return;
      cache.set(referralId, { ...current, coordinator, responseCount, hiredBadge });
    } catch (error: unknown) {
      console.error('Failed to refresh the Responses panel', { id: referralId, error });
    }
  }
</script>

<!-- The wrapper was the Angular component's :host. -->
<div class="referral-detail">
  {#if isNotOpen}
    <section class="pane closed" aria-labelledby="referral-closed-heading">
      <h2 id="referral-closed-heading">This referral is no longer open</h2>
      <p>Referrals are open for 14 days.</p>
      <a href={resolve('/(app)/referrals/[filter=referralFilter]', { filter: 'open' })}>
        See open referrals
      </a>
    </section>
  {:else if isHandledByPage}
    <!-- The inbox page shows the portal-unavailable or membership state. -->
  {:else if referralResource.error}
    <p class="pane error" role="alert">{(referralResource.error as Error).message}</p>
  {:else if view}
    {#key view.referral.id}
      <article class="pane" aria-labelledby="referral-heading">
        <header>
          <p class="eyebrow">{view.submitted} · {view.daysOpen}</p>
          <h2 id="referral-heading" tabindex="-1" {@attach focusOnMount}>{view.title}</h2>
          <p class="meta">
            {view.responses}
            {#if view.referral.hiredBadge}
              · <span class="pill hired">A member was hired</span>
              {#if !view.referral.outreach}
                <span>You can still reach out.</span>
              {/if}
            {/if}
          </p>
        </header>

        <dl class="facts">
          <div>
            <dt>Due</dt>
            <dd>{view.dueDate}</dd>
          </div>
          <div>
            <dt>Services</dt>
            <dd>{view.services}</dd>
          </div>
          <div>
            <dt>Area</dt>
            <dd>{view.area}</dd>
          </div>
          <div>
            <dt>Birth location</dt>
            <dd>{view.referral.birthLocation || 'Not provided'}</dd>
          </div>
          <div>
            <dt>Cost offset</dt>
            <dd>{view.costOffset}</dd>
          </div>
          {#if view.referral.prefersSpanish}
            <div>
              <dt>Language</dt>
              <dd>Requester prefers Spanish</dd>
            </div>
          {/if}
          {#if view.referral.otherInfo}
            <div class="wide">
              <dt>Notes</dt>
              <dd>{view.referral.otherInfo}</dd>
            </div>
          {/if}
        </dl>

        {#if view.referral.contact}
          {@const contact = view.referral.contact}
          <section class="contact revealed" aria-labelledby="contact-heading">
            <h3 id="contact-heading" bind:this={contactHeading} tabindex="-1">
              {contact.fullName || 'Contact details'}
            </h3>
            <p class="contact-links">
              {#if contact.email}
                <a href={'mailto:' + contact.email}>{contact.email}</a>
              {/if}
              {#if contact.phone}
                <a href={'tel:' + contact.phone}>{contact.phone}</a>
              {/if}
            </p>
            {#if view.sentAt}
              <p class="sent" role="status">You reached out {view.sentAt}.</p>
            {/if}
            {#if uncopiedOutreach}
              <div class="uncopied" role="alert">
                <p>{uncopiedOutreach.warning}</p>
                <p class="uncopied-message">{uncopiedOutreach.message}</p>
              </div>
            {/if}
          </section>
          <ReferralOutcomeControl
            {api}
            referralId={view.referral.id}
            outcome={view.referral.outcome}
            onSaved={onOutcomeSaved}
          />
        {:else}
          <section class="contact" aria-labelledby="contact-heading">
            <h3 id="contact-heading">Contact details</h3>
            <p>{view.contactHint}</p>
          </section>

          {#if view.referral.offlineResponse}
            <p class="offline-note">
              The Referral Coordinator recorded that you responded outside the portal.
            </p>
            <ReferralOutcomeControl
              {api}
              referralId={view.referral.id}
              outcome={view.referral.outcome}
              onSaved={onOutcomeSaved}
            />
          {/if}

          {#if view.referral.outreachSender}
            <ReferralOutreachComposer
              {api}
              referral={view.referral}
              sender={view.referral.outreachSender}
              onSent={onOutreachSent}
            />
          {/if}
        {/if}

        {#if view.referral.coordinator}
          <ReferralResponsesPanel
            {api}
            referralId={view.referral.id}
            coordinator={view.referral.coordinator}
            onChanged={onOfflineResponsesChanged}
          />
        {/if}
      </article>
    {/key}
  {:else}
    <p class="pane loading" role="status">Loading referral...</p>
  {/if}
</div>

<style lang="scss">
  .referral-detail {
    display: block;
  }

  .pane {
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    margin: 0;
    padding: var(--space-m);
  }

  .loading {
    color: var(--color-ink-soft);
    text-align: center;
  }

  .error {
    background: var(--color-error-soft);
    border-color: var(--color-error-soft);
    color: var(--color-error);
  }

  .closed {
    text-align: center;

    h2 {
      margin-block: 0 var(--space-2xs);
    }

    p {
      color: var(--color-ink-soft);
      margin-block: 0 var(--space-s);
    }
  }

  header {
    margin-block-end: var(--space-s);
  }

  h2 {
    margin: 0;

    &:focus {
      outline: none;
    }
  }

  .eyebrow,
  .meta {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    margin: 0;
  }

  .pill {
    border-radius: 999px;
    font-size: var(--step--2);
    padding: 1px var(--space-2xs);
  }

  /* A member was hired: informational only, the Referral stays open to Outreach. */
  .hired {
    background: var(--color-success-soft);
    color: var(--color-success);
  }

  .facts {
    display: grid;
    gap: var(--space-xs) var(--space-m);
    grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    margin: 0;

    .wide {
      grid-column: 1 / -1;
    }
  }

  dt {
    color: var(--color-ink-soft);
    font-size: var(--step--2);
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .contact {
    background: var(--color-sand);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--border-radius-md);
    margin-block-start: var(--space-m);
    padding: var(--space-xs) var(--space-s);

    h3 {
      font-size: var(--step-0);
      margin: 0 0 var(--space-3xs);
    }

    p {
      color: var(--color-ink-soft);
      font-size: var(--step--1);
      margin: 0;
    }

    /* After Outreach: the requester's details, solid and easy to act on. */
    &.revealed {
      background: var(--color-primary-soft);
      border-style: solid;
      border-color: var(--color-primary-soft);

      h3 {
        font-size: var(--step-1);

        &:focus {
          outline: none;
        }
      }

      .contact-links {
        color: var(--color-ink);
        display: flex;
        flex-wrap: wrap;
        font-size: var(--step-0);
        gap: var(--space-3xs) var(--space-s);
        margin-block-end: var(--space-2xs);
      }

      a {
        overflow-wrap: anywhere;
      }
    }
  }

  /* An Offline Response names you: you responded outside the portal. */
  .offline-note {
    font-size: var(--step--1);
    margin: var(--space-s) 0 0;
  }

  .uncopied {
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
    color: var(--color-error);
    margin-block-start: var(--space-s);
    padding: var(--space-xs) var(--space-s);

    p {
      margin: 0 0 var(--space-2xs);
    }
  }

  .uncopied-message {
    background: var(--color-surface);
    border-radius: var(--border-radius-md);
    color: var(--color-ink);
    padding: var(--space-xs);
    white-space: pre-wrap;
  }
</style>
