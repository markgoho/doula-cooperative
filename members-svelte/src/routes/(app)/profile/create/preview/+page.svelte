<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { getMembers } from '#lib/context/get-members.ts';
  import { getWizard } from '#lib/create-profile/get-wizard.ts';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import PreviewStep from '#lib/create-profile/PreviewStep.svelte';

  const { member, request } = getMembers();
  const wizard = getWizard();
</script>

<PreviewStep
  {member}
  {request}
  {wizard}
  goToStep={(step: WizardStep) => void goToStep(step)}
  onFinished={() => goto(resolve('/(app)/profile'))}
/>
