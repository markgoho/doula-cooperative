<script lang="ts">
  import { resolve } from '$app/paths';
  import type { Request } from '../api/request';
  import AlertBanner from '../components/AlertBanner.svelte';
  import type { MemberStore } from '../members/member-store.svelte';
  import ProfilePreview from './ProfilePreview.svelte';
  import { createProfileState } from './profile-state.svelte';

  let {
    member,
    request,
    fetchFn = fetch,
  }: {
    member: MemberStore;
    request: Request;
    /** Raw fetch for the ImageKit image check (never `request`). */
    fetchFn?: typeof fetch;
  } = $props();

  const profileState = createProfileState({
    get member() {
      return member;
    },
    get request() {
      return request;
    },
    get fetchFn() {
      return fetchFn;
    },
  });

  const user = $derived(member.value);
  const profile = $derived(profileState.value);
</script>

<div class="profile-preview-page">
  <nav>
    <a href={resolve('/(app)/profile')}>Back to Edit Profile</a>
  </nav>

  {#if !user}
    <p>Loading your profile...</p>
  {:else if !user.slug}
    <AlertBanner variant="warning">
      <h2>Profile Setup Required</h2>
      <p>You don't have a doula profile set up yet.</p>
      <p>
        Visit the <a href={resolve('/(app)/membership')}>Membership page</a> for more information.
      </p>
    </AlertBanner>
  {:else if profile}
    <div class="preview">
      <ProfilePreview {profile} imageUrl={profileState.imageUrl} />
    </div>
  {:else if profileState.loading}
    <p>Loading your profile...</p>
  {:else}
    <AlertBanner variant="error">
      <h2>Profile Load Error</h2>
      <p>We encountered an issue loading your profile.</p>
      <button class="button button--primary" onclick={() => profileState.reload()}>Retry</button>
    </AlertBanner>
  {/if}
</div>

<style lang="scss">
  .profile-preview-page {
    display: block;
    padding-block-start: var(--space-s);
  }

  nav {
    margin-block-end: var(--space-s);

    a {
      font-size: var(--step--1);
      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
      text-underline-offset: 0.18em;
    }
  }

  .preview {
    margin-block-start: var(--space-m);
  }
</style>
