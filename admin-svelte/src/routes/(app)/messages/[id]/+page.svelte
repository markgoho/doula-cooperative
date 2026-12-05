<script lang="ts">
  import { page } from '$app/state';
  import { messagesApi } from '#lib/api/messages-api.ts';
  import { getAdmin } from '#lib/context/get-admin.ts';
  import MessageDetail from '#lib/messages/MessageDetail.svelte';

  const { request } = getAdmin();
  const api = messagesApi(request);
</script>

<MessageDetail {api} id={page.params.id ?? ''} />
