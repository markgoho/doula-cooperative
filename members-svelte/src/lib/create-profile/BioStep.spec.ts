import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import BioStep from './BioStep.svelte';
import { WizardState } from './wizard-state.svelte';

describe('BioStep', () => {
  it('pre-fills the bio from the wizard', () => {
    setup({ bio: 'Existing bio text' });

    expect(screen.getByLabelText('Bio *')).toHaveValue('Existing bio text');
  });

  it('requires a bio', async () => {
    const { user } = setup({ bio: 'text' });

    await user.clear(screen.getByLabelText('Bio *'));
    await user.tab();

    expect(await screen.findByText('Bio is required')).toBeVisible();
  });

  it('saves the bio and goes to the contact step on Next', async () => {
    const { user, goToStep, wizard } = setup({ bio: 'My bio' });

    await user.type(screen.getByLabelText('Bio *'), '  ');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(wizard.bio).toBe('My bio');
    expect(wizard.completedSteps.has('bio')).toBe(true);
    expect(goToStep).toHaveBeenCalledWith('contact');
  });

  it('goes back to the tags step', async () => {
    const { user, goToStep } = setup({ bio: 'text' });

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(goToStep).toHaveBeenCalledWith('tags');
  });

  it('disables Next when the bio is empty', () => {
    setup({ bio: '' });

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});

function setup({ bio = '' }: { bio?: string } = {}) {
  const wizard = new WizardState();
  wizard.bio = bio;
  const goToStep = vi.fn();
  render(BioStep, { wizard, goToStep });
  const user = userEvent.setup();
  return { user, wizard, goToStep };
}
