<script lang="ts">
  import ChangeEmail from '#lib/change-email/ChangeEmail.svelte';
  import { getMembers } from '#lib/context/get-members.ts';

  const { session } = getMembers();
</script>

<ChangeEmail {session} />
