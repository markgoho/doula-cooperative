import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ContactStep from './ContactStep.svelte';
import { WizardState } from './wizard-state.svelte';
import type { ContactInfo } from './wizard-types';

describe('ContactStep', () => {
  it('pre-fills the contact details from the wizard', () => {
    setup({
      contactInfo: {
        businessName: 'My Biz',
        phone: '555-1234',
        email: 'me@example.com',
        website: 'mybiz.com',
      },
    });

    expect(screen.getByLabelText('Business Name')).toHaveValue('My Biz');
    expect(screen.getByLabelText('Phone')).toHaveValue('555-1234');
    expect(screen.getByLabelText('Email')).toHaveValue('me@example.com');
    expect(screen.getByLabelText('Website')).toHaveValue('mybiz.com');
  });

  it('flags an invalid email', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Email'), 'invalid-email');
    await user.tab();

    expect(await screen.findByText('Please enter a valid email address')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('saves the contact details and goes to the image step on Next', async () => {
    const { user, goToStep, wizard } = setup();

    await user.type(screen.getByLabelText('Business Name'), 'My Business ');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(wizard.contactInfo.businessName).toBe('My Business');
    expect(wizard.completedSteps.has('contact')).toBe(true);
    expect(goToStep).toHaveBeenCalledWith('image');
  });

  it('goes back to the bio step', async () => {
    const { user, goToStep } = setup();

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(goToStep).toHaveBeenCalledWith('bio');
  });

  it('saves the contact details when going back', async () => {
    const { user, wizard } = setup();

    await user.type(screen.getByLabelText('Phone'), '555-9999');
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(wizard.contactInfo.phone).toBe('555-9999');
    expect(wizard.completedSteps.has('contact')).toBe(false);
  });

  it('marks the contact step completed on Next', async () => {
    const { user, wizard } = setup();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(wizard.completedSteps.has('contact')).toBe(true);
  });
});

function setup({
  contactInfo = { businessName: '', phone: '', email: '', website: '' },
}: { contactInfo?: ContactInfo } = {}) {
  const wizard = new WizardState();
  wizard.contactInfo = contactInfo;
  const goToStep = vi.fn();
  render(ContactStep, { wizard, goToStep });
  const user = userEvent.setup();
  return { user, wizard, goToStep };
}
