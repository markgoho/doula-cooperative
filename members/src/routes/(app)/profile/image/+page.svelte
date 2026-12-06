<script lang="ts">
  import { getMembers } from '#lib/context/get-members.ts';
  import EditProfileImage from '#lib/profile/EditProfileImage.svelte';

  const { member, request } = getMembers();
</script>

<EditProfileImage {member} {request} />
