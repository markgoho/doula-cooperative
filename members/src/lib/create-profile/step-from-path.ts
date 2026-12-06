import { type WizardStep, WIZARD_STEPS } from './wizard-types';

/** The wizard step a path is on; 'personal' when it names none. */
export function stepFromPath(pathname: string): WizardStep {
  return WIZARD_STEPS.find((step) => pathname.includes(`/profile/create/${step}`)) ?? 'personal';
}
