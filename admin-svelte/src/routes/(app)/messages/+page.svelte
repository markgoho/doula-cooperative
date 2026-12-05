<script lang="ts">
  import { messagesApi } from '#lib/api/messages-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import Messages from '#lib/messages/Messages.svelte';

  const { request } = getAdmin();
</script>

<Messages api={messagesApi(request)} />
