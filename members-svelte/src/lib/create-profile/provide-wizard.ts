import { setContext } from 'svelte';
import { WIZARD_CONTEXT_KEY } from './wizard-context';
import { WizardState } from './wizard-state.svelte';

/** A fresh wizard state in context for the step pages; dropped when the wizard layout unmounts. */
export function provideWizard(): WizardState {
  const wizard = new WizardState();
  setContext(WIZARD_CONTEXT_KEY, wizard);
  return wizard;
}
