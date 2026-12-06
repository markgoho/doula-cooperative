<script lang="ts">
  // The create-profile wizard. Its state lives in this layout's context, so
  // leaving the wizard drops it.
  import type { Snippet } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { getMembers } from '#lib/context/get-members.ts';
  import CreateProfileWizard from '#lib/create-profile/CreateProfileWizard.svelte';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import { provideWizard } from '#lib/create-profile/provide-wizard.ts';
  import { stepFromPath } from '#lib/create-profile/step-from-path.ts';

  let { children }: { children: Snippet } = $props();

  const { member } = getMembers();
  const wizard = provideWizard();
</script>

<CreateProfileWizard
  {member}
  {wizard}
  currentStep={stepFromPath(page.url.pathname)}
  onStepBlocked={(step: WizardStep) => void goToStep(step, { replaceState: true })}
  onHasProfile={() => void goto(resolve('/(app)/profile'))}
>
  {@render children()}
</CreateProfileWizard>
