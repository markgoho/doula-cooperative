<script lang="ts">
  import { resolve } from '$app/paths';
  import type { SignedInUser } from '../session/session';
  import type { Member } from '../types/member';

  let {
    user,
    member,
    pathname,
  }: {
    /** The signed-in user, or null/undefined; the nav shows only when signed in. */
    user: SignedInUser | null | undefined;
    /** The Member document, once loaded. */
    member: Member | undefined;
    /** The current path, for the active nav item. */
    pathname: string;
  } = $props();

  // Profile pages need a verified email and an Active Membership.
  const canEditProfile = $derived(!!user?.emailVerified && !!member?.membershipActive);
  const hasProfile = $derived(!!member?.profileCreatedAt);
</script>

<!-- Styles: portal-styles/_header.scss, loaded globally from app.scss. -->
<header class="header">
  <nav class="navbar">
    <a class="navbar__logo" href={resolve('/')}>
      <h2>Doula Cooperative</h2>
    </a>
    {#if user}
      <ul class="navbar__nav">
        <li class:active={pathname === '/membership'}>
          <a href={resolve('/(app)/membership')} class="navbar__link">Membership</a>
        </li>
      </ul>
      {#if canEditProfile}
        {#if hasProfile}
          <a href={resolve('/(app)/profile')} class="navbar__cta button navbar__button">
            Edit Profile
          </a>
        {:else}
          <a href={resolve('/(app)/profile/create')} class="navbar__cta button navbar__button">
            Create Profile
          </a>
        {/if}
      {/if}
    {/if}
  </nav>
</header>
