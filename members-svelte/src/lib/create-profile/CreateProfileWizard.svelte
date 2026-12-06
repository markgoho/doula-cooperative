<script lang="ts">
  // The wizard shell: heading, step indicator and the current step. Also the
  // step guard (Angular's wizardStepGuard): a step whose earlier steps aren't
  // complete isn't shown, and the member is sent to the first incomplete step.
  import type { Snippet } from 'svelte';
  import type { MemberStore } from '../members/member-store.svelte';
  import StepIndicator from './StepIndicator.svelte';
  import type { WizardState } from './wizard-state.svelte';
  import type { WizardStep } from './wizard-types';

  let {
    member,
    wizard,
    currentStep,
    onStepBlocked,
    onHasProfile,
    children,
  }: {
    member: MemberStore;
    wizard: WizardState;
    currentStep: WizardStep;
    /** Navigates to the first incomplete step (the layout passes goto, replacing history). */
    onStepBlocked: (step: WizardStep) => void;
    /** The member already has a profile: navigates to /profile. */
    onHasProfile: () => void;
    children: Snippet;
  } = $props();

  const user = $derived(member.value);
  const allowed = $derived(wizard.canNavigateToStep(currentStep));

  $effect(() => {
    if (!allowed) onStepBlocked(wizard.getFirstIncompleteStep());
  });

  $effect(() => {
    if (user?.profileCreatedAt) onHasProfile();
  });

  // Pre-fill before the step reads its starting values.
  $effect.pre(() => {
    if (user) wizard.initializeFromMember(user);
  });
</script>

<div class="create-profile-wizard">
  <h1>Create Your Doula Profile</h1>

  {#if !user}
    <div class="loading-message">
      <p>Loading...</p>
    </div>
  {:else}
    <StepIndicator {currentStep} completedSteps={wizard.completedSteps} />

    {#if allowed && wizard.initialized}
      {@render children()}
    {/if}
  {/if}
</div>

<style lang="scss">
  .create-profile-wizard {
    display: block;
    container: profileform / inline-size;
    max-width: 44rem;
    margin-inline: auto;
  }

  .loading-message {
    text-align: center;
    padding: var(--space-xl);
  }
</style>
