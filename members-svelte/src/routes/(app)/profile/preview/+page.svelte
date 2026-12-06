<script lang="ts">
  import { getMembers } from '#lib/context/get-members.ts';
  import ProfilePreviewPage from '#lib/profile/ProfilePreviewPage.svelte';

  const { member, request } = getMembers();
</script>

<ProfilePreviewPage {member} {request} />
