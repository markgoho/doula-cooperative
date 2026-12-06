<script lang="ts">
  let {
    label,
    size = 'default',
    color = 'default',
  }: { label: string; size?: 'default' | 'small'; color?: 'default' | 'accent' } = $props();
</script>

<span class="tag" class:small={size === 'small'} class:accent={color === 'accent'}>{label}</span>

<style lang="scss">
  // Port of portal-styles/_tag.scss (which targets Angular's :host).
  .tag {
    display: inline-block;
    padding: 0.3em 0.8em;
    border-radius: 999px;
    width: max-content;
    background-color: var(--color-primary-soft);
    color: var(--color-primary-strong);
    font-weight: var(--font-weight-semibold);
    font-size: var(--step--1);

    &.small {
      padding: 0.2em 0.7em;
      font-size: var(--step--2);
    }

    &.accent {
      background-color: var(--color-primary);
      color: var(--color-on-primary);
    }
  }
</style>
