<script lang="ts">
  import { getMembers } from '#lib/context/get-members.ts';
  import ForgotPassword from '#lib/forgot-password/ForgotPassword.svelte';

  const { session } = getMembers();
</script>

<ForgotPassword {session} />
