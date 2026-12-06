<script lang="ts">
  import { getReferralInbox } from '#lib/referrals/get-referral-inbox.ts';
  import ReferralDetail from '#lib/referrals/ReferralDetail.svelte';
  import type { PageProps } from './$types';

  let { params }: PageProps = $props();

  const { api, cache, listRefresh } = getReferralInbox();
</script>

<ReferralDetail {api} {cache} {listRefresh} id={params.id} />
