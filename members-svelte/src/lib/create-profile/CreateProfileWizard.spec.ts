import { render, screen } from '@testing-library/svelte';
import { createRawSnippet, flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { fakeMember } from '../testing/fake-member-store';
import type { Member } from '../types/member';
import CreateProfileWizard from './CreateProfileWizard.svelte';
import { fakeReactiveMember } from './testing/fake-reactive-member.svelte';
import { WizardState } from './wizard-state.svelte';
import type { WizardStep } from './wizard-types';

const member: Member = fakeMember({
  uid: 'test-uid',
  email: 'test@example.com',
  name: 'Test User',
  slug: 'test-user',
});

describe('CreateProfileWizard', () => {
  it('shows a loading message while the member document loads', () => {
    setup({ memberLoading: true });

    expect(screen.getByText('Loading...')).toBeVisible();
  });

  it('shows the step indicator once the member document loads', () => {
    setup();

    expect(screen.getByRole('navigation', { name: 'Profile creation progress' })).toBeVisible();
  });

  it('sends a member who already has a profile to /profile', () => {
    const { store, onHasProfile } = setup({ memberLoading: true });

    store.value = { ...member, profileCreatedAt: new Date() };
    flushSync();

    expect(onHasProfile).toHaveBeenCalled();
  });

  it('pre-fills the name from the member document', () => {
    const { store, wizard } = setup({ memberLoading: true });

    store.value = member;
    flushSync();

    expect(wizard.personalInfo.title).toBe('Test User');
  });

  it('pre-fills the email from the member document', () => {
    const { store, wizard } = setup({ memberLoading: true });

    store.value = member;
    flushSync();

    expect(wizard.contactInfo.email).toBe('test@example.com');
  });

  it('pre-fills the slug from the member document', () => {
    const { store, wizard } = setup({ memberLoading: true });

    store.value = member;
    flushSync();

    expect(wizard.resolvedSlug).toBe('test-user');
  });

  it('pre-fills only once', () => {
    const { store, wizard } = setup({ memberLoading: true });

    store.value = member;
    flushSync();
    expect(wizard.personalInfo.title).toBe('Test User');

    wizard.personalInfo = { title: 'Changed', pronouns: '', credentials: '' };
    store.value = { ...member, name: 'Another Name' };
    flushSync();

    expect(wizard.personalInfo.title).toBe('Changed');
  });

  it('handles a member without a name', () => {
    const { store, wizard } = setup({ memberLoading: true });

    store.value = { ...member, name: undefined };
    flushSync();

    expect(wizard.initialized).toBe(true);
    expect(wizard.personalInfo.title).toBe('');
  });

  it('does not redirect when the member has no profile yet', () => {
    const { store, onHasProfile } = setup({ memberLoading: true });

    store.value = member;
    flushSync();

    expect(onHasProfile).not.toHaveBeenCalled();
  });

  it('lets a member with a slug but no profile into the wizard', () => {
    const { onHasProfile, wizard } = setup();

    expect(wizard.initialized).toBe(true);
    expect(wizard.resolvedSlug).toBe('test-user');
    expect(screen.getByText('Step content')).toBeVisible();
    expect(onHasProfile).not.toHaveBeenCalled();
  });

  describe('step guard', () => {
    it('shows the personal step without any completed steps', () => {
      const { onStepBlocked } = setup({ currentStep: 'personal' });

      expect(screen.getByText('Step content')).toBeVisible();
      expect(onStepBlocked).not.toHaveBeenCalled();
    });

    it('sends the member to personal when tags is reached before completing it', () => {
      const { onStepBlocked } = setup({ currentStep: 'tags' });

      expect(onStepBlocked).toHaveBeenCalledWith('personal');
      expect(screen.queryByText('Step content')).toBeNull();
    });

    it('allows tags after personal is completed', () => {
      const { onStepBlocked } = setup({ currentStep: 'tags', completedSteps: ['personal'] });

      expect(screen.getByText('Step content')).toBeVisible();
      expect(onStepBlocked).not.toHaveBeenCalled();
    });

    it('sends the member to the first incomplete step when skipping ahead', () => {
      const { onStepBlocked } = setup({
        currentStep: 'contact',
        completedSteps: ['personal', 'tags'],
      });

      expect(onStepBlocked).toHaveBeenCalledWith('bio');
      expect(screen.queryByText('Step content')).toBeNull();
    });

    it('allows the image step when every earlier step is completed', () => {
      const { onStepBlocked } = setup({
        currentStep: 'image',
        completedSteps: ['personal', 'tags', 'bio', 'contact'],
      });

      expect(screen.getByText('Step content')).toBeVisible();
      expect(onStepBlocked).not.toHaveBeenCalled();
    });

    it('allows preview when every earlier step is completed', () => {
      const { onStepBlocked } = setup({
        currentStep: 'preview',
        completedSteps: ['personal', 'tags', 'bio', 'contact', 'image'],
      });

      expect(screen.getByText('Step content')).toBeVisible();
      expect(onStepBlocked).not.toHaveBeenCalled();
    });

    it('sends preview to the image step when the image step is not completed', () => {
      const { onStepBlocked } = setup({
        currentStep: 'preview',
        completedSteps: ['personal', 'tags', 'bio', 'contact'],
      });

      expect(onStepBlocked).toHaveBeenCalledWith('image');
      expect(screen.queryByText('Step content')).toBeNull();
    });
  });
});

const stepContent = createRawSnippet(() => ({ render: () => '<p>Step content</p>' }));

function setup({
  memberLoading = false,
  currentStep = 'personal',
  completedSteps = [],
}: {
  /** The member document hasn't loaded yet (the spec may set `store.value` later). */
  memberLoading?: boolean;
  currentStep?: WizardStep;
  completedSteps?: WizardStep[];
} = {}) {
  const store = fakeReactiveMember(memberLoading ? undefined : member);
  const wizard = new WizardState();
  for (const step of completedSteps) wizard.completeStep(step);
  const onStepBlocked = vi.fn();
  const onHasProfile = vi.fn();
  render(CreateProfileWizard, {
    member: store,
    wizard,
    currentStep,
    onStepBlocked,
    onHasProfile,
    children: stepContent,
  });
  return { store, wizard, onStepBlocked, onHasProfile };
}
