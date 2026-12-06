<script lang="ts">
  import { getWizard } from '#lib/create-profile/get-wizard.ts';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import BioStep from '#lib/create-profile/BioStep.svelte';

  const wizard = getWizard();
</script>

<BioStep {wizard} goToStep={(step: WizardStep) => void goToStep(step)} />
