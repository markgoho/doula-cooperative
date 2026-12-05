<script lang="ts">
  import { resolve } from '$app/paths';
  import type { SignedInUser } from '../session/session';

  let {
    user,
    pathname,
    onSignOut,
  }: {
    /** The signed-in user, or null; the nav shows only for an admin. */
    user: SignedInUser | null;
    /** The current path, for the active nav item. */
    pathname: string;
    onSignOut: () => void;
  } = $props();

  const navItems = [
    { route: '/(app)/members', href: '/members', label: 'Members' },
    { route: '/(app)/unclaimed', href: '/unclaimed', label: 'Unclaimed' },
    { route: '/(app)/match-requests', href: '/match-requests', label: 'Match Requests' },
    { route: '/(app)/messages', href: '/messages', label: 'Messages' },
  ] as const;

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(`${href}/`);
  }
</script>

<!-- Styles: portal-styles/_header.scss, loaded globally from app.scss. -->
<header class="header">
  <nav class="navbar">
    <a class="navbar__logo" href={resolve('/(app)')}>
      <h2>Doula Cooperative Admin</h2>
    </a>
    {#if user?.isAdmin}
      <ul class="navbar__nav">
        {#each navItems as item (item.href)}
          <li class:active={isActive(item.href)}>
            <a href={resolve(item.route)} class="navbar__link">{item.label}</a>
          </li>
        {/each}
      </ul>
      <button type="button" class="button navbar__button navbar__cta" onclick={onSignOut}>
        Sign Out
      </button>
    {/if}
  </nav>
</header>
