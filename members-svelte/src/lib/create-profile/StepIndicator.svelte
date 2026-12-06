<script lang="ts">
  import { resolve } from '$app/paths';
  import { STEP_ROUTE_IDS } from './step-route-ids';
  import type { WizardStep } from './wizard-types';

  const STEPS: { key: WizardStep; label: string }[] = [
    { key: 'personal', label: 'Personal Info' },
    { key: 'tags', label: 'Services' },
    { key: 'bio', label: 'Bio' },
    { key: 'contact', label: 'Contact' },
    { key: 'image', label: 'Photo' },
    { key: 'preview', label: 'Preview' },
  ];

  let {
    currentStep,
    completedSteps,
  }: { currentStep: WizardStep; completedSteps: ReadonlySet<WizardStep> } = $props();
</script>

<nav aria-label="Profile creation progress">
  <ol class="step-list">
    {#each STEPS as step, i (step.key)}
      {@const completed = completedSteps.has(step.key)}
      {@const current = currentStep === step.key}
      <li
        class="step"
        class:step--completed={completed}
        class:step--current={current}
        aria-current={current ? 'step' : undefined}
      >
        {#if completed || current}
          <a href={resolve(STEP_ROUTE_IDS[step.key])} class="step__link">
            <span class="step__number">
              {#if completed && !current}
                <span aria-hidden="true">&#10003;</span>
              {:else}
                {i + 1}
              {/if}
            </span>
            <span class="step__label">{step.label}</span>
          </a>
        {:else}
          <span class="step__link step__link--disabled" aria-disabled="true">
            <span class="step__number">{i + 1}</span>
            <span class="step__label">{step.label}</span>
          </span>
        {/if}
      </li>
    {/each}
  </ol>
</nav>

<style lang="scss">
  .step-list {
    display: flex;
    list-style: none;
    padding: 0;
    margin: 0 0 var(--space-m);
    gap: var(--space-2xs);
    overflow-x: auto;
  }

  .step {
    flex: 1;
    min-width: 5rem;
  }

  .step__link {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3xs);
    padding: var(--space-xs) var(--space-3xs);
    text-decoration: none;
    color: var(--color-ink-soft);
    border-bottom: 2px solid var(--color-line);
    transition:
      border-color 0.2s,
      color 0.2s;

    &:hover {
      border-color: var(--color-primary);
      color: var(--color-ink);
    }

    &--disabled {
      cursor: not-allowed;

      &:hover {
        border-color: var(--color-line);
        color: var(--color-ink-soft);
      }
    }
  }

  .step--current .step__link {
    color: var(--color-primary-strong);
    border-color: var(--color-primary);
    font-weight: var(--font-weight-bold);
  }

  .step--completed .step__link {
    color: var(--color-primary-strong);
    border-color: var(--color-primary);
  }

  .step__number {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    border: 1px solid var(--color-control-border);
    background: var(--color-surface);
    font-size: var(--step--1);
    font-weight: var(--font-weight-bold);
  }

  .step--completed .step__number {
    background-color: var(--color-primary);
    color: var(--color-on-primary);
    border-color: var(--color-primary);
  }

  .step--current .step__number {
    background-color: var(--color-primary-soft);
    border-color: var(--color-primary);
  }

  .step__label {
    font-size: var(--step--2);
    text-align: center;
    white-space: nowrap;
  }

  @container profileform (max-width: 35rem) {
    .step__label {
      display: none;
    }

    .step {
      min-width: 2.75rem;
    }
  }
</style>
