import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import StepIndicator from './StepIndicator.svelte';
import type { WizardStep } from './wizard-types';

describe('StepIndicator', () => {
  it('shows every step label', () => {
    setup();

    for (const label of ['Personal Info', 'Services', 'Bio', 'Contact', 'Photo', 'Preview']) {
      expect(screen.getByText(label)).toBeVisible();
    }
  });

  it('marks the current step with aria-current', () => {
    setup({ currentStep: 'tags' });

    expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
  });

  it('shows a checkmark for completed steps', () => {
    setup({ currentStep: 'bio', completedSteps: new Set(['personal', 'tags']) });

    expect(screen.getAllByText('✓')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Services/ })).toHaveAttribute(
      'href',
      '/profile/create/tags',
    );
  });

  it('does not link to incomplete future steps', () => {
    setup({ currentStep: 'personal' });

    const disabledSteps = screen.getAllByText(
      (_, element) => element?.getAttribute('aria-disabled') === 'true',
    );
    expect(disabledSteps.length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});

function setup({
  currentStep = 'personal',
  completedSteps = new Set(),
}: { currentStep?: WizardStep; completedSteps?: ReadonlySet<WizardStep> } = {}) {
  render(StepIndicator, { currentStep, completedSteps });
}
