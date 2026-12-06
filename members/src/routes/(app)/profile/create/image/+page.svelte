<script lang="ts">
  import { getMembers } from '#lib/context/get-members.ts';
  import { getWizard } from '#lib/create-profile/get-wizard.ts';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import ImageStep from '#lib/create-profile/ImageStep.svelte';

  const { member, request } = getMembers();
  const wizard = getWizard();
</script>

<ImageStep {member} {request} {wizard} goToStep={(step: WizardStep) => void goToStep(step)} />
