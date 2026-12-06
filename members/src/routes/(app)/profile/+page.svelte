<script lang="ts">
  import { getMembers } from '#lib/context/get-members.ts';
  import EditProfile from '#lib/profile/EditProfile.svelte';

  const { member, request } = getMembers();
</script>

<EditProfile {member} {request} />
