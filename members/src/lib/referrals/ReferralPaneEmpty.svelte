<!--
  Right pane of the Referral inbox when no Referral is selected.
  Hidden when the panes stack, so the list leads on narrow screens.
-->
<div class="referral-pane-empty">
  <p>Select a referral to see its details.</p>
</div>

<style lang="scss">
  .referral-pane-empty {
    display: block;
    background: var(--color-surface);
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--border-radius-md);
    padding: var(--space-l);
    text-align: center;
  }

  p {
    color: var(--color-ink-soft);
    margin: 0;
  }

  @container referral-inbox (inline-size < 48rem) {
    .referral-pane-empty {
      display: none;
    }
  }
</style>
