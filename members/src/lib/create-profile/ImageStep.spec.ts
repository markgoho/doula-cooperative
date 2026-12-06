import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { fakeMember, fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import ImageStep from './ImageStep.svelte';
import { WizardState } from './wizard-state.svelte';

const IMAGE_PATH = '/api/profiles/test-user/image';

describe('ImageStep', () => {
  it('shows the upload prompt first', () => {
    setup();

    expect(screen.getByText('Choose a professional headshot photo')).toBeVisible();
    expect(screen.getByText('Choose File')).toBeVisible();
  });

  it('offers to skip', () => {
    setup();

    expect(screen.getByRole('button', { name: 'Skip for now' })).toBeVisible();
  });

  it('completes the step and goes to preview on skip', async () => {
    const { user, goToStep, wizard } = setup();

    await user.click(screen.getByRole('button', { name: 'Skip for now' }));

    expect(wizard.completedSteps.has('image')).toBe(true);
    expect(goToStep).toHaveBeenCalledWith('preview');
  });

  it('goes back to the contact step', async () => {
    const { user, goToStep } = setup();

    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(goToStep).toHaveBeenCalledWith('contact');
  });

  it('rejects a file that is not a JPEG, PNG or WebP', async () => {
    const { user } = setup();

    const input = screen.getByLabelText(/Choose File/);
    input.removeAttribute('accept'); // Allow selecting any file to test validation
    await user.upload(input, new File(['test'], 'test.gif', { type: 'image/gif' }));

    expect(screen.getByText('Please select a valid image (JPEG, PNG, or WebP).')).toBeVisible();
  });

  it('uploads the chosen photo, then offers Next', async () => {
    const { user, request } = setup();

    await user.upload(
      screen.getByLabelText(/Choose File/),
      new File(['jpeg'], 'photo.jpg', { type: 'image/jpeg' }),
    );
    expect(screen.getByRole('img', { name: 'Preview of selected photo' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Upload Photo' }));

    expect(await screen.findByText('Photo uploaded successfully!')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next' })).toBeVisible();
    expect(request).toHaveBeenCalledWith('POST', IMAGE_PATH, expect.anything());
  });
});

function setup() {
  const original = {
    createObjectURL: Reflect.get(URL, 'createObjectURL') as unknown,
    revokeObjectURL: Reflect.get(URL, 'revokeObjectURL') as unknown,
  };
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() });
  onTestFinished(() => {
    Object.assign(URL, original);
  });

  const member = fakeMemberStore({ value: fakeMember({ slug: 'test-user' }) });
  const request = fakeRequest({ [`POST ${IMAGE_PATH}`]: { success: true } });
  const wizard = new WizardState();
  const goToStep = vi.fn();
  render(ImageStep, { member, request, wizard, goToStep });
  const user = userEvent.setup();
  return { user, request, wizard, goToStep };
}
