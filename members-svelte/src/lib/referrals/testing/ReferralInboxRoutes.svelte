<script lang="ts">
  // Mirrors the `/referrals/[filter=referralFilter]` route tree for specs:
  // the inbox layout, with the empty pane or the selected Referral. Clicks on
  // /referrals links navigate the test router, as SvelteKit's router would.
  import { referralFilter } from '../../../params/referralFilter';
  import type { ReferralInboxContext } from '../referral-inbox-context';
  import ReferralDetail from '../ReferralDetail.svelte';
  import ReferralInbox from '../ReferralInbox.svelte';
  import ReferralPaneEmpty from '../ReferralPaneEmpty.svelte';
  import type { TestRouter } from './test-router.svelte';

  let { inbox, router }: { inbox: ReferralInboxContext; router: TestRouter } = $props();

  const match = $derived.by(() => {
    const [, root, slug, id] = router.pathname.split('/');
    const filter = root === 'referrals' && slug ? referralFilter(slug) : undefined;
    return filter ? { filter, id } : undefined;
  });

  function onclick(event: MouseEvent): void {
    const href = (event.target as Element | null)?.closest('a')?.getAttribute('href');
    if (!href?.startsWith('/referrals')) return;
    event.preventDefault();
    router.navigate(href);
  }
</script>

<svelte:document {onclick} />

{#if match}
  <ReferralInbox
    api={inbox.api}
    cache={inbox.cache}
    listRefresh={inbox.listRefresh}
    filter={match.filter}
    pathname={router.pathname}
  >
    {#if match.id}
      <ReferralDetail
        api={inbox.api}
        cache={inbox.cache}
        listRefresh={inbox.listRefresh}
        id={match.id}
      />
    {:else}
      <ReferralPaneEmpty />
    {/if}
  </ReferralInbox>
{/if}
