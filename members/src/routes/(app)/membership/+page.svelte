<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { membershipApi } from '#lib/api/membership-api.ts';
  import { getMembers } from '#lib/context/get-members.ts';
  import Membership from '#lib/membership/Membership.svelte';
  import { signedInUid } from '#lib/members/signed-in-uid.ts';

  const { session, request, member } = getMembers();
  const api = membershipApi(request, signedInUid(member));
</script>

<Membership
  {member}
  {api}
  {session}
  onSignedOut={() => void goto(resolve('/(auth)/sign-in'))}
  onOpenProfileWizard={() => goto(resolve('/(app)/profile/create'))}
/>
