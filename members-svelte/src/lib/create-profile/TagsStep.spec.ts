import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import TagsStep from './TagsStep.svelte';
import { WizardState } from './wizard-state.svelte';

describe('TagsStep', () => {
  it('shows every available tag', () => {
    setup();

    for (const tag of [
      'Birth Doula',
      'Postpartum Doula',
      'Body Ready Birth Instructor',
      'Spinning Babies Parent Educator',
    ]) {
      expect(screen.getByRole('checkbox', { name: tag })).toBeVisible();
    }
  });

  it('pre-selects tags from the wizard', () => {
    setup({ selectedTags: ['Birth Doula'] });

    expect(screen.getByRole('checkbox', { name: 'Birth Doula' })).toBeChecked();
  });

  it('toggles a tag on click', async () => {
    const { user } = setup();

    const checkbox = screen.getByRole('checkbox', { name: 'Birth Doula' });
    await user.click(checkbox);

    expect(checkbox).toBeChecked();
  });

  it('asks for a tag when none is selected and Next is clicked', async () => {
    const { user, goToStep } = setup();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByText('Please select at least one service or specialty.')).toBeVisible();
    expect(goToStep).not.toHaveBeenCalled();
  });

  it('saves the tags and goes to the bio step on Next', async () => {
    const { user, goToStep, wizard } = setup();

    await user.click(screen.getByRole('checkbox', { name: 'Postpartum Doula' }));
    await user.click(screen.getByRole('checkbox', { name: 'Birth Doula' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(wizard.selectedTags).toEqual(['Postpartum Doula', 'Birth Doula']);
    expect(wizard.completedSteps.has('tags')).toBe(true);
    expect(goToStep).toHaveBeenCalledWith('bio');
  });

  it('keeps the selection and goes back to the personal step', async () => {
    const { user, goToStep, wizard } = setup();

    await user.click(screen.getByRole('checkbox', { name: 'Birth Doula' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(goToStep).toHaveBeenCalledWith('personal');
    expect(wizard.selectedTags).toEqual(['Birth Doula']);
  });
});

function setup({ selectedTags = [] }: { selectedTags?: string[] } = {}) {
  const wizard = new WizardState();
  wizard.selectedTags = selectedTags;
  const goToStep = vi.fn();
  render(TagsStep, { wizard, goToStep });
  const user = userEvent.setup();
  return { user, wizard, goToStep };
}
