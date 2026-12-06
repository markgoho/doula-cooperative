import { getContext } from 'svelte';
import { WIZARD_CONTEXT_KEY } from './wizard-context';
import type { WizardState } from './wizard-state.svelte';

export function getWizard(): WizardState {
  const wizard = getContext<WizardState | undefined>(WIZARD_CONTEXT_KEY);
  if (!wizard) throw new Error('getWizard: no provideWizard() in the wizard layout');
  return wizard;
}
