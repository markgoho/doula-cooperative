<script lang="ts">
  import { resolve } from '$app/paths';
  import type { MembersApi } from '../api/members-api';
  import AlertBanner from '../components/AlertBanner.svelte';
  import ProfilePreview from '../profile/ProfilePreview.svelte';
  import { createMemberDetail } from './member-detail.svelte';

  let { api, uid }: { api: MembersApi; uid: string } = $props();

  const detail = createMemberDetail(
    () => api,
    () => uid,
  );

  const member = $derived(detail.member.value);
  const profile = $derived(detail.profile.value);

  $effect(() => {
    if (member?.slug) detail.loadProfile(member);
  });
</script>

<div class="member-profile-preview">
  <nav class="page-nav">
    <a href={resolve('/(app)/members/[uid]', { uid })}>Back to Member</a>
    <a href={resolve('/(app)/members/[uid]/profile/edit', { uid })}>Edit Profile</a>
  </nav>

  <h1>Profile Preview</h1>

  {#if detail.member.loading}
    <p>Loading member details...</p>
  {:else if detail.errorMessage}
    <AlertBanner variant="error">{detail.errorMessage}</AlertBanner>
  {:else if !member?.slug}
    <AlertBanner variant="warning">This member does not have a linked profile.</AlertBanner>
  {:else if detail.profileLoading && !profile}
    <p>Loading profile preview...</p>
  {:else if detail.profileErrorMessage}
    <AlertBanner variant="error">{detail.profileErrorMessage}</AlertBanner>
  {:else if profile}
    <ProfilePreview {profile} imageUrl={detail.profileImageUrl} />
  {/if}
</div>

<style lang="scss">
  .member-profile-preview {
    display: grid;
    gap: var(--space-m);
    padding-block-start: var(--space-s);
  }

  .page-nav {
    display: flex;
    gap: var(--space-s);
    flex-wrap: wrap;

    a {
      font-size: var(--step--1);
      font-weight: var(--font-weight-bold);
      color: var(--color-primary-strong);
      text-underline-offset: 0.18em;
    }
  }

  h1 {
    margin-block: 0;
  }
</style>
