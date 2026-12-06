<script lang="ts">
  // Two-pane Referral inbox: the list on the left, filtered by the route
  // (`/referrals/[filter]`), and the selected Referral (child route
  // `/referrals/[filter]/[id]`, rendered as `children`) on the right. The
  // panes stack on narrow screens.
  import { untrack, type Snippet } from 'svelte';
  import { resolve } from '$app/paths';
  import type { ReferralsApi } from '../api/referrals-api';
  import { createResource } from '../resource.svelte';
  import { formatDueDate } from './format-due-date';
  import { formatResponseCount } from './format-response-count';
  import { formatServices } from './format-services';
  import { MembershipRequiredError } from './membership-required-error';
  import type { ReferralDetailCache } from './referral-detail-cache.svelte';
  import type { ReferralListRefresh } from './referral-list-refresh.svelte';
  import { ReferralPortalDisabledError } from './referral-portal-disabled-error';
  import { OUTCOME_LABELS } from './referral.constants';
  import type { ReferralFilter, ReferralList, ReferralListItem } from './referral.types';
  import { getRelativeTime } from './referral.utilities';
  import ReferralMembershipRequired from './ReferralMembershipRequired.svelte';
  import ReferralPortalUnavailable from './ReferralPortalUnavailable.svelte';

  let {
    api,
    cache,
    listRefresh,
    filter,
    pathname,
    children,
  }: {
    api: Pick<ReferralsApi, 'listReferrals'>;
    /** Page-scoped cache of Referral details, for prefetching. */
    cache: ReferralDetailCache;
    /** Bumped by the pane after a change; the list reloads. */
    listRefresh: ReferralListRefresh;
    /** The list filter, from the `[filter]` route param. */
    filter: ReferralFilter;
    /** The current path, for the active filter and row. */
    pathname: string;
    /** The right pane: the empty state or the selected Referral. */
    children: Snippet;
  } = $props();

  /** Whether you sent Outreach on this Referral, or an Offline Response names you. */
  function hasResponded(referral: ReferralListItem): boolean {
    return referral.outreach !== undefined || referral.offlineResponse !== undefined;
  }

  const REFERRAL_FILTERS: Record<
    ReferralFilter,
    {
      label: string;
      empty: string;
      select: (referrals: ReferralListItem[]) => ReferralListItem[];
    }
  > = {
    open: {
      label: 'Open',
      empty: 'No open referrals right now. Check back soon.',
      select: (referrals) => referrals.filter((referral) => referral.isOpen),
    },
    // Every Referral you responded to, at any age: your Outreach, or an
    // Offline Response the Referral Coordinator recorded for you.
    'my-outreach': {
      label: 'My Outreach',
      empty: "You haven't sent Outreach yet.",
      select: (referrals) => referrals.filter((referral) => hasResponded(referral)),
    },
    // Referrals you responded to with no Referral Outcome yet.
    'needs-outcome': {
      label: 'Needs outcome',
      empty: 'Nothing to record. After you send Outreach, record how it went here.',
      select: (referrals) =>
        referrals.filter((referral) => hasResponded(referral) && !referral.outcome),
    },
    // Every Referral regardless of age, for the Referral Coordinator.
    all: {
      label: 'All referrals',
      empty: 'No referrals yet.',
      select: (referrals) => referrals,
    },
  };

  const MEMBER_FILTER_IDS: ReferralFilter[] = ['open', 'my-outreach', 'needs-outcome'];
  const COORDINATOR_FILTER_IDS: ReferralFilter[] = [...MEMBER_FILTER_IDS, 'all'];
  const EMPTY_LIST: ReferralList = { referrals: [], showsAllReferrals: false };

  /** Your own state on a list row, when you reached out. */
  function ownState(
    referral: ReferralListItem,
  ): { label: string; tone: 'mine' | 'todo' } | undefined {
    if (referral.outcome) {
      return { label: `You: ${OUTCOME_LABELS[referral.outcome]}`, tone: 'mine' };
    }
    if (referral.outreach) return { label: 'You reached out · Record outcome', tone: 'todo' };
    if (referral.offlineResponse) {
      return { label: 'You responded outside the portal · Record outcome', tone: 'todo' };
    }
    return undefined;
  }

  // Like Angular's resource loader, the request itself is untracked.
  const referrals = createResource(() => untrack(() => api.listReferrals()));

  // Reload (keeping the current rows on screen) when the pane reports a
  // change, such as sent Outreach.
  $effect(() => {
    if (listRefresh.version === 0) return;
    untrack(() => referrals.reload());
  });

  const isPortalDisabled = $derived(referrals.error instanceof ReferralPortalDisabledError);
  const isMembershipRequired = $derived(referrals.error instanceof MembershipRequiredError);

  // A failed reload shows no rows or counts, as before it loaded.
  const list = $derived(referrals.error ? EMPTY_LIST : (referrals.value ?? EMPTY_LIST));

  // Fetch open Referrals' details up front so choosing one shows it at
  // once. Only open ones: a Coordinator's list holds up to 200, and each
  // detail costs several reads. Rows also prefetch on hover and focus.
  $effect(() => {
    for (const referral of list.referrals) {
      if (referral.isOpen) untrack(() => void cache.prefetch(referral.id));
    }
  });

  const emptyMessage = $derived(REFERRAL_FILTERS[filter].empty);

  const filterOptions = $derived.by(() => {
    const ids = list.showsAllReferrals ? COORDINATOR_FILTER_IDS : MEMBER_FILTER_IDS;
    return ids.map((id) => ({
      id,
      label: REFERRAL_FILTERS[id].label,
      count: REFERRAL_FILTERS[id].select(list.referrals).length,
    }));
  });

  const rows = $derived(REFERRAL_FILTERS[filter].select(list.referrals));

  /** Active on its own path and anything under it, like routerLinkActive. */
  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function dueDate(referral: ReferralListItem): string {
    return formatDueDate(referral.estimatedDueDate) ?? 'not provided';
  }

  function services(referral: ReferralListItem): string {
    return formatServices(referral.services) || 'No services listed';
  }

  /** Warm a Referral's detail on hover or focus, ahead of the click. */
  function prefetch(id: string): void {
    void cache.prefetch(id);
  }
</script>

<!-- The wrapper was the Angular component's :host. -->
<div class="referral-inbox">
  <section class="referrals-page">
    <h1>Referrals</h1>

    {#if isPortalDisabled}
      <ReferralPortalUnavailable />
    {:else if isMembershipRequired}
      <ReferralMembershipRequired />
    {:else}
      <div class="inbox-container">
        <div class="inbox">
          <div class="list-pane">
            <div class="filters" role="group" aria-label="Filter referrals">
              {#each filterOptions as option (option.id)}
                {@const href = resolve('/(app)/referrals/[filter=referralFilter]', {
                  filter: option.id,
                })}
                <a
                  class="filter"
                  class:active={isActive(href)}
                  {href}
                  aria-current={isActive(href) ? 'page' : undefined}
                >
                  {option.label} ({option.count})
                </a>
              {/each}
            </div>
            <p class="referrals-note">Referrals stay open for 14 days after they're submitted.</p>

            {#if referrals.error}
              <p class="error" role="alert">{(referrals.error as Error).message}</p>
            {:else if referrals.value === undefined}
              <p class="loading" role="status">Loading referrals...</p>
            {:else if rows.length === 0}
              <p class="empty-state">{emptyMessage}</p>
            {:else}
              <ul class="rows" aria-label="Referrals">
                {#each rows as referral (referral.id)}
                  {@const href = resolve('/(app)/referrals/[filter=referralFilter]/[id]', {
                    filter,
                    id: referral.id,
                  })}
                  {@const state = ownState(referral)}
                  <li>
                    <a
                      class="row"
                      class:active={isActive(href)}
                      {href}
                      aria-current={isActive(href) ? 'page' : undefined}
                      onpointerenter={() => prefetch(referral.id)}
                      onfocus={() => prefetch(referral.id)}
                    >
                      <span class="row-main">
                        <strong>{referral.area || 'Area not provided'}</strong>
                        <span>Due {dueDate(referral)} · {services(referral)}</span>
                      </span>
                      <span class="row-meta">
                        <span>{getRelativeTime(referral.submitted)}</span>
                        <span>{formatResponseCount(referral.responseCount)}</span>
                        {#if state}
                          <span class="pill {state.tone}">{state.label}</span>
                        {/if}
                        {#if referral.hiredBadge}
                          <span class="pill hired">A member was hired</span>
                        {/if}
                      </span>
                    </a>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>

          <div class="detail-pane">
            {@render children()}
          </div>
        </div>
      </div>
    {/if}
  </section>
</div>

<style lang="scss">
  .referral-inbox {
    display: block;
    padding-block: var(--space-xs);
  }

  .inbox-container {
    container: referral-inbox / inline-size;
  }

  .inbox {
    align-items: start;
    display: grid;
    gap: var(--space-m);
    grid-template-columns: minmax(18rem, 2fr) 3fr;
  }

  /* Panes stack on narrow screens: the list, then the selected Referral. */
  @container referral-inbox (inline-size < 48rem) {
    .inbox {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .list-pane,
  .detail-pane {
    min-inline-size: 0;
  }

  .detail-pane {
    inset-block-start: var(--space-s);
    position: sticky;
  }

  @container referral-inbox (inline-size < 48rem) {
    .detail-pane {
      position: static;
    }
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3xs);
    margin-block-end: var(--space-xs);
  }

  .filter {
    background: var(--color-surface);
    border: 1px solid var(--color-control-border);
    border-radius: 999px;
    color: var(--color-ink);
    display: inline-block;
    font-size: var(--step--1);
    padding: var(--space-3xs) var(--space-xs);
    text-decoration: none;

    &.active {
      background: var(--color-deep);
      border-color: var(--color-deep);
      color: var(--color-on-deep);
    }
  }

  .referrals-note {
    color: var(--color-ink-soft);
    font-size: var(--step--1);
    margin-block: 0 var(--space-xs);
  }

  .loading,
  .empty-state {
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    color: var(--color-ink-soft);
    margin: 0;
    padding: var(--space-l);
    text-align: center;
  }

  .error {
    background: var(--color-error-soft);
    border-radius: var(--border-radius-md);
    color: var(--color-error);
    margin: 0;
    padding: var(--space-xs) var(--space-s);
  }

  .rows {
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    list-style: none;
    margin: 0;
    padding: 0;

    li + li {
      border-block-start: 1px solid var(--color-line);
    }
  }

  .row {
    color: inherit;
    display: grid;
    gap: var(--space-3xs);
    padding: var(--space-xs) var(--space-s);
    text-decoration: none;

    &:hover {
      background: var(--color-ground);
    }

    &.active {
      background: var(--color-primary-soft);
      box-shadow: inset 3px 0 var(--color-primary);
    }
  }

  .row-main {
    display: grid;

    span {
      color: var(--color-ink-soft);
      font-size: var(--step--1);
    }
  }

  .row-meta {
    align-items: center;
    color: var(--color-ink-soft);
    display: flex;
    flex-wrap: wrap;
    font-size: var(--step--2);
    gap: var(--space-2xs);
  }

  .pill {
    border-radius: 999px;
    font-size: var(--step--2);
    padding: 1px var(--space-2xs);
  }

  /* You reached out but haven't recorded an outcome. */
  .todo {
    background: var(--color-clay-soft);
    color: var(--color-clay);
  }

  /* A member was hired: informational only, the Referral stays open to Outreach. */
  .hired {
    background: var(--color-success-soft);
    color: var(--color-success);
  }

  .mine {
    background: var(--color-primary-soft);
    color: var(--color-primary-strong);
  }
</style>
