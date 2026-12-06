<script lang="ts">
  // The two-pane Referral inbox. Its detail cache and list-refresh signal live
  // in context created here, never at module level: the cache holds revealed
  // requester contact details and must die with the page.
  import { page } from '$app/state';
  import { referralsApi } from '#lib/api/referrals-api.ts';
  import { getMembers } from '#lib/context/get-members.ts';
  import { signedInUid } from '#lib/members/signed-in-uid.ts';
  import { provideReferralInbox } from '#lib/referrals/provide-referral-inbox.ts';
  import ReferralInbox from '#lib/referrals/ReferralInbox.svelte';
  import type { LayoutProps } from './$types';

  let { children, params }: LayoutProps = $props();

  const { request, member } = getMembers();
  const { api, cache, listRefresh } = provideReferralInbox(
    referralsApi(request, signedInUid(member)),
  );
</script>

<ReferralInbox {api} {cache} {listRefresh} filter={params.filter} pathname={page.url.pathname}>
  {@render children()}
</ReferralInbox>
