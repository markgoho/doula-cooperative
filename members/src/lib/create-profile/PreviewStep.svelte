<script lang="ts">
  import type { Request } from '../api/request';
  import AlertBanner from '../components/AlertBanner.svelte';
  import type { MemberStore } from '../members/member-store.svelte';
  import { memberProfileApi } from '../profile/member-profile-api';
  import ProfilePreview from '../profile/ProfilePreview.svelte';
  import type { ProfileSection } from '../profile/profile-section';
  import type { WizardState } from './wizard-state.svelte';
  import type { WizardStep } from './wizard-types';

  /** The wizard step that edits each section of the preview. */
  const SECTION_STEPS: Record<ProfileSection, WizardStep> = {
    personal: 'personal',
    tags: 'tags',
    bio: 'bio',
    contact: 'contact',
    image: 'image',
  };

  let {
    member,
    request,
    wizard,
    goToStep,
    onFinished,
  }: {
    member: MemberStore;
    request: Request;
    wizard: WizardState;
    goToStep: (step: WizardStep) => void;
    /** The profile was created: navigates to /profile. */
    onFinished: () => Promise<void>;
  } = $props();

  let loading = $state(false);
  let errorMessage = $state('');

  const profileData = $derived(wizard.buildProfileData());

  function editSection(section: ProfileSection) {
    goToStep(SECTION_STEPS[section]);
  }

  async function onFinish() {
    if (loading) return;

    loading = true;
    errorMessage = '';

    try {
      await memberProfileApi(member, request).createProfile(wizard.buildProfileData());
      // Reload the member so profileCreatedAt switches the header to Edit Profile
      member.reload();
      // No reset: the wizard state dies with the wizard layout when this lands on /profile.
      await onFinished();
    } catch (error) {
      errorMessage =
        error instanceof Error ? error.message : 'Failed to create profile. Please try again.';
    } finally {
      loading = false;
    }
  }
</script>

<div class="wizard-step">
  <h2>Preview Your Profile</h2>
  <p class="step-description">
    Here's how your profile will appear on our public doula directory. Click "Edit" next to any
    section to make changes.
  </p>

  {#if errorMessage}
    <AlertBanner variant="error">{errorMessage}</AlertBanner>
  {/if}

  <!-- No image: as in Angular, the preview shows the placeholder until the profile exists. -->
  <div class="preview-wrapper">
    <ProfilePreview profile={profileData} showEditLinks={true} oneditsection={editSection} />
  </div>

  <div class="form-actions">
    <button type="button" class="button button--primary" onclick={onFinish} disabled={loading}>
      {#if loading}
        <span>Creating Profile...</span>
      {:else}
        <span>Finish</span>
      {/if}
    </button>
  </div>
</div>

<style lang="scss">
  .wizard-step {
    display: block;
  }

  .step-description {
    color: var(--color-ink-soft);
    margin-block-end: var(--space-m);
  }

  .preview-wrapper {
    margin-block: var(--space-m);
    padding: var(--space-m);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    background-color: var(--color-ground);
    container-type: inline-size;
  }

  .form-actions {
    display: flex;
    gap: var(--space-xs);
    justify-content: flex-end;
    margin-block-start: var(--space-s);
  }

  // Stack full-width on narrow screens, matching the other wizard steps.
  @container profileform (max-width: 30rem) {
    .form-actions {
      flex-direction: column;
      align-self: stretch;

      .button {
        width: 100%;
      }
    }
  }
</style>
