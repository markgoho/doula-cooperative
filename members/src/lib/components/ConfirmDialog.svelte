<script lang="ts">
  // A modal <dialog> asking the admin to confirm. The parent owns `open`;
  // Escape calls ondismiss (oncancel by default); Cancel calls oncancel.
  let {
    open,
    title,
    message,
    confirmButtonText = 'Confirm',
    confirmButtonVariant = 'primary',
    cancelButtonText = 'Cancel',
    disabled = false,
    onconfirm,
    oncancel,
    ondismiss,
  }: {
    open: boolean;
    title: string;
    message: string;
    confirmButtonText?: string;
    confirmButtonVariant?: 'primary' | 'danger';
    cancelButtonText?: string;
    /** True while the confirmed action runs: the confirm button shows Processing... */
    disabled?: boolean;
    onconfirm: () => void;
    oncancel: () => void;
    /** Escape. Defaults to oncancel; pass it when Cancel does more than close. */
    ondismiss?: () => void;
  } = $props();

  let dialog = $state<HTMLDialogElement>();

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  });

  const uid = $props.id();
  const titleId = `dialog-title-${uid}`;
</script>

<dialog
  bind:this={dialog}
  class="confirm-dialog"
  aria-labelledby={titleId}
  oncancel={(event) => {
    event.preventDefault();
    (ondismiss ?? oncancel)();
  }}
>
  <div class="dialog-content">
    <h3 id={titleId}>{title}</h3>
    <p>{message}</p>
    <div class="dialog-actions">
      <button type="button" class="button button--secondary" onclick={oncancel}>
        {cancelButtonText}
      </button>
      <button
        type="button"
        class="button"
        class:button--danger={confirmButtonVariant === 'danger'}
        onclick={onconfirm}
        {disabled}
      >
        {#if disabled}
          <span class="button-loading">
            <span class="loading-spinner" aria-hidden="true"></span>
            <span>Processing...</span>
          </span>
        {:else}
          {confirmButtonText}
        {/if}
      </button>
    </div>
  </div>
</dialog>

<style lang="scss">
  // Shared with the members portal; edit portal-styles/_confirm-dialog.scss.
  @use 'portal-styles/confirm-dialog';
</style>
