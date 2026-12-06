<script lang="ts">
  import { getWizard } from '#lib/create-profile/get-wizard.ts';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import TagsStep from '#lib/create-profile/TagsStep.svelte';

  const wizard = getWizard();
</script>

<TagsStep {wizard} goToStep={(step: WizardStep) => void goToStep(step)} />
