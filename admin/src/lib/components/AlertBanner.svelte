<script lang="ts">
  import type { Snippet } from 'svelte';

  type AlertVariant = 'success' | 'error' | 'warning' | 'info';

  const ROLE_MAP: Record<AlertVariant, 'alert' | 'status' | undefined> = {
    error: 'alert',
    success: 'status',
    warning: undefined,
    info: undefined,
  };

  let { variant = 'info', children }: { variant?: AlertVariant; children: Snippet } = $props();
</script>

<div class="alert-banner {variant}" role={ROLE_MAP[variant]}>
  {@render children()}
</div>

<style lang="scss">
  // Port of portal-styles/_alert-banner.scss (which targets Angular's :host).
  .alert-banner {
    display: block;
    padding: var(--space-xs) var(--space-s);
    border-radius: var(--border-radius-md);
    margin-block-end: var(--space-m);
  }

  .success {
    background: var(--color-success-soft);
    color: var(--color-success);
    font-weight: var(--font-weight-semibold);
  }

  .error {
    background: var(--color-error-soft);
    color: var(--color-error);
    font-weight: var(--font-weight-semibold);
  }

  .warning {
    background: var(--color-warning-soft);
    color: var(--color-ink);

    :global(h2) {
      margin-block-end: var(--space-xs);
    }

    :global(p) {
      margin-block-end: var(--space-xs);

      &:last-child {
        margin-block-end: 0;
      }
    }
  }

  .info {
    background: var(--color-primary-soft);
    font-size: var(--step--1);
    color: var(--color-ink);
  }
</style>
