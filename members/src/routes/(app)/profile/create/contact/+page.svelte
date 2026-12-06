<script lang="ts">
  import { getWizard } from '#lib/create-profile/get-wizard.ts';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import ContactStep from '#lib/create-profile/ContactStep.svelte';

  const wizard = getWizard();
</script>

<ContactStep {wizard} goToStep={(step: WizardStep) => void goToStep(step)} />
