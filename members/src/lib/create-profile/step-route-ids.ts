import type { WizardStep } from './wizard-types';

/** Each wizard step's route id, for resolve(). */
export const STEP_ROUTE_IDS = {
  personal: '/(app)/profile/create/personal',
  tags: '/(app)/profile/create/tags',
  bio: '/(app)/profile/create/bio',
  contact: '/(app)/profile/create/contact',
  image: '/(app)/profile/create/image',
  preview: '/(app)/profile/create/preview',
} as const satisfies Record<WizardStep, string>;
