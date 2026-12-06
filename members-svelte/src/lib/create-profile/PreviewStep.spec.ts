import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { fakeMember, fakeMemberStore } from '../testing/fake-member-store';
import { fakeRequest } from '../testing/fake-request';
import PreviewStep from './PreviewStep.svelte';
import { WizardState } from './wizard-state.svelte';
import type { ContactInfo, PersonalInfo } from './wizard-types';

const PROFILE_PATH = '/api/profiles/test-user';

describe('PreviewStep', () => {
  it('previews the profile', () => {
    setup();

    expect(screen.getByText('Jane Doe')).toBeVisible();
    expect(screen.getByText('I am a doula.')).toBeVisible();
    expect(screen.getByLabelText('No photo uploaded')).toBeVisible();
  });

  it('shows edit links', () => {
    setup();

    expect(screen.getAllByText('Edit').length).toBeGreaterThan(0);
  });

  it('goes to the matching step when Edit is clicked', async () => {
    const { user, goToStep } = setup();

    await user.click(screen.getByRole('button', { name: 'Edit personal info' }));

    expect(goToStep).toHaveBeenCalledWith('personal');
  });

  it('creates the profile, reloads the member and goes to /profile', async () => {
    const { user, request, member, onFinished } = setup();

    await user.click(screen.getByRole('button', { name: 'Finish' }));

    await waitFor(() => expect(onFinished).toHaveBeenCalled());
    expect(request).toHaveBeenCalledWith('POST', PROFILE_PATH, expect.anything());
    expect(member.reload).toHaveBeenCalled();
  });

  it('shows the error when creating the profile fails', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => spy.mockRestore());
    const { user, onFinished } = setup({ create: new ApiError(409, null) });

    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(
      await screen.findByText('Profile already exists. Try refreshing the page.'),
    ).toBeVisible();
    expect(onFinished).not.toHaveBeenCalled();
  });

  it('shows Creating Profile... while the profile is created', async () => {
    const { user } = setup({ create: () => new Promise(() => {}) });

    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('Creating Profile...')).toBeVisible();
  });

  it('sends the assembled profile', async () => {
    const { user, request } = setup({
      personalInfo: { title: 'Sarah Smith', pronouns: 'they/them', credentials: 'CPD' },
      tags: ['Postpartum Doula', 'Lactation Support'],
      bio: 'Supporting families with care.',
      contactInfo: {
        businessName: 'Smith Doula Services',
        phone: '555-9876',
        email: 'sarah@example.com',
        website: 'sarahdoula.com',
      },
    });

    await user.click(screen.getByRole('button', { name: 'Finish' }));

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('POST', PROFILE_PATH, {
        title: 'Sarah Smith',
        bio: 'Supporting families with care.',
        pronouns: 'they/them',
        credentials: 'CPD',
        tags: ['Postpartum Doula', 'Lactation Support'],
        contact: {
          business_name: 'Smith Doula Services',
          phone: '555-9876',
          email: 'sarah@example.com',
          website: 'sarahdoula.com',
        },
      }),
    );
  });

  it('shows the assembled profile', () => {
    setup({
      personalInfo: { title: 'Sarah Smith', pronouns: 'they/them', credentials: 'CPD' },
      tags: ['Postpartum Doula', 'Lactation Support'],
      bio: 'Supporting families with care.',
      contactInfo: {
        businessName: 'Smith Doula Services',
        phone: '555-9876',
        email: 'sarah@example.com',
        website: 'sarahdoula.com',
      },
    });

    for (const text of [
      'Sarah Smith',
      'they/them',
      'CPD',
      'Supporting families with care.',
      'Postpartum Doula',
      'Lactation Support',
      'Smith Doula Services',
      'sarah@example.com',
    ]) {
      expect(screen.getByText(text)).toBeVisible();
    }
  });
});

function setup({
  personalInfo = { title: 'Jane Doe', pronouns: '', credentials: '' },
  tags = [],
  bio = 'I am a doula.',
  contactInfo,
  create = (body: unknown) => ({ success: true, profile: body }),
}: {
  personalInfo?: PersonalInfo;
  tags?: string[];
  bio?: string;
  contactInfo?: ContactInfo;
  create?: unknown;
} = {}) {
  const member = fakeMemberStore({ value: fakeMember({ slug: 'test-user' }) });
  const request = fakeRequest({ [`POST ${PROFILE_PATH}`]: create });
  const wizard = new WizardState();
  wizard.personalInfo = personalInfo;
  wizard.selectedTags = tags;
  wizard.bio = bio;
  if (contactInfo) wizard.contactInfo = contactInfo;
  const goToStep = vi.fn();
  const onFinished = vi.fn(async () => {});
  render(PreviewStep, { member, request, wizard, goToStep, onFinished });
  const user = userEvent.setup();
  return { user, request, member, wizard, goToStep, onFinished };
}
