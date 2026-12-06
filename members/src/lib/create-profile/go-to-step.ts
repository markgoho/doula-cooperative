import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { STEP_ROUTE_IDS } from './step-route-ids';
import type { WizardStep } from './wizard-types';

/** Navigates to a wizard step (the guard in the wizard layout may redirect). */
export function goToStep(
  step: WizardStep,
  options: { replaceState?: boolean } = {},
): Promise<void> {
  return goto(resolve(STEP_ROUTE_IDS[step]), options);
}
