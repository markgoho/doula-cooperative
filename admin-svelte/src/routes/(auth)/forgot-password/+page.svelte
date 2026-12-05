<script lang="ts">
  import ForgotPassword from '#lib/forgot-password/ForgotPassword.svelte';
  import { getAdmin } from '#lib/context/get-admin.ts';

  const { session } = getAdmin();
</script>

<ForgotPassword {session} />
