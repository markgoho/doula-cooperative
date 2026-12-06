<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { membershipApi } from '#lib/api/membership-api.ts';
  import { getMembers } from '#lib/context/get-members.ts';
  import { getWizard } from '#lib/create-profile/get-wizard.ts';
  import { goToStep } from '#lib/create-profile/go-to-step.ts';
  import type { WizardStep } from '#lib/create-profile/wizard-types.ts';
  import PersonalInfoStep from '#lib/create-profile/PersonalInfoStep.svelte';
  import { signedInUid } from '#lib/members/signed-in-uid.ts';

  const { member, request } = getMembers();
  const wizard = getWizard();
  const membership = membershipApi(request, signedInUid(member));
</script>

<PersonalInfoStep
  {member}
  {membership}
  {wizard}
  goToStep={(step: WizardStep) => void goToStep(step)}
  onCancel={() => void goto(resolve('/(app)/membership'))}
/>
