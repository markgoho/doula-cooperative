<script lang="ts">
  import { resolve } from '$app/paths';
  import type { SettingsApi } from '../api/settings-api';
  import ReferralPortalSwitch from '../referral-portal-switch/ReferralPortalSwitch.svelte';
  import type { DashboardCounts } from './dashboard-counts';

  let { loadCounts, settings }: { loadCounts: DashboardCounts; settings: SettingsApi } = $props();

  // Each count loads on its own; a failed or pending one shows 0, as before.
  let counts = $state({
    totalMembers: 0,
    totalUnclaimed: 0,
    pendingMatchRequests: 0,
    pendingMessages: 0,
  });

  const keys = [
    'totalMembers',
    'totalUnclaimed',
    'pendingMatchRequests',
    'pendingMessages',
  ] as const;

  $effect(() => {
    for (const key of keys) {
      loadCounts[key]().then(
        (value) => (counts[key] = value),
        (error: unknown) => console.error(`Dashboard: failed to load ${key}`, error),
      );
    }
  });
</script>

<h1>Admin Dashboard</h1>

<div class="dashboard-grid">
  <a href={resolve('/(app)/members')} class="dashboard-card">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M117.25,157.92a60,60,0,1,0-66.5,0A95.83,95.83,0,0,0,3.53,195.63a8,8,0,1,0,13.4,8.74,80,80,0,0,1,134.14,0,8,8,0,0,0,13.4-8.74A95.83,95.83,0,0,0,117.25,157.92ZM40,108a44,44,0,1,1,44,44A44.05,44.05,0,0,1,40,108Zm210.14,98.7a8,8,0,0,1-11.07-2.33A79.83,79.83,0,0,0,172,168a8,8,0,0,1,0-16,44,44,0,1,0-16.34-84.87,8,8,0,1,1-5.94-14.85,60,60,0,0,1,55.53,105.64,95.83,95.83,0,0,1,47.22,37.71A8,8,0,0,1,250.14,206.7Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Members</h2>
      <p class="card-description">Manage member accounts and profiles</p>
      <div class="card-stats">
        <span class="stat-item">
          <strong>{counts.totalMembers}</strong> Active Members
        </span>
      </div>
    </div>
  </a>
  <a href={resolve('/(app)/unclaimed')} class="dashboard-card">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Unclaimed Profiles</h2>
      <p class="card-description">Members with profiles who haven't created accounts</p>
      <div class="card-stats">
        <span class="stat-item">
          <strong>{counts.totalUnclaimed}</strong> Unclaimed
        </span>
      </div>
    </div>
  </a>
  <a href={resolve('/(app)/match-requests')} class="dashboard-card">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M230.33,141.06a24.34,24.34,0,0,0-18.61-4.77C230.5,117.33,240,98.48,240,80c0-26.47-21.29-48-47.46-48A47.58,47.58,0,0,0,156,48.75,47.58,47.58,0,0,0,119.46,32C93.29,32,72,53.53,72,80c0,11,3.24,21.69,10.06,33a31.87,31.87,0,0,0-14.75,8.4L44.69,144H16A16,16,0,0,0,0,160v40a16,16,0,0,0,16,16H120a7.93,7.93,0,0,0,1.94-.24l64-16a6.94,6.94,0,0,0,1.19-.4L226,182.82l.44-.2a24.6,24.6,0,0,0,3.93-41.56ZM119.46,48A31.15,31.15,0,0,1,148.6,67a8,8,0,0,0,14.8,0,31.15,31.15,0,0,1,29.14-19C209.59,48,224,62.65,224,80c0,19.51-15.79,41.58-45.66,63.9l-11.09,2.55A28,28,0,0,0,140,112H100.68C92.05,100.36,88,90.12,88,80,88,62.65,102.41,48,119.46,48ZM16,160H40v40H16Zm203.43,8.21-38,16.18L119,200H56V155.31l22.63-22.62A15.86,15.86,0,0,1,89.94,128H140a12,12,0,0,1,0,24H112a8,8,0,0,0,0,16h32a8.32,8.32,0,0,0,1.79-.2l67-15.41.31-.08a8.6,8.6,0,0,1,6.3,15.9Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Match Requests</h2>
      <p class="card-description">Manage doula match requests from potential clients</p>
      <div class="card-stats">
        <span class="stat-item">
          <strong>{counts.pendingMatchRequests}</strong> Pending
        </span>
      </div>
    </div>
  </a>
  <a href={resolve('/(app)/messages')} class="dashboard-card">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM203.43,64,128,133.15,52.57,64ZM216,192H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Messages</h2>
      <p class="card-description">View and respond to contact form messages</p>
      <div class="card-stats">
        <span class="stat-item">
          <strong>{counts.pendingMessages}</strong> Pending
        </span>
      </div>
    </div>
  </a>
  <a href={resolve('/(app)/analytics')} class="dashboard-card">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M224,200h-8V40a8,8,0,0,0-8-8H152a8,8,0,0,0-8,8V80H96a8,8,0,0,0-8,8v40H48a8,8,0,0,0-8,8v64H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16ZM160,48h40V200H160ZM104,96h40V200H104ZM56,144H88v56H56Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Analytics</h2>
      <p class="card-description">View membership trends and statistics</p>
    </div>
  </a>
  <ReferralPortalSwitch api={settings} />
  <div class="dashboard-card dashboard-card--disabled">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm88-29.84q.06-2.16,0-4.32l14.92-18.64a8,8,0,0,0,1.48-7.06,107.21,107.21,0,0,0-10.88-26.25,8,8,0,0,0-6-3.93l-23.72-2.64q-1.48-1.56-3-3L186,40.54a8,8,0,0,0-3.94-6,107.71,107.71,0,0,0-26.25-10.87,8,8,0,0,0-7.06,1.49L130.16,40Q128,40,125.84,40L107.2,25.11a8,8,0,0,0-7.06-1.48A107.6,107.6,0,0,0,73.89,34.51a8,8,0,0,0-3.93,6L67.32,64.27q-1.56,1.49-3,3L40.54,70a8,8,0,0,0-6,3.94,107.71,107.71,0,0,0-10.87,26.25,8,8,0,0,0,1.49,7.06L40,125.84Q40,128,40,130.16L25.11,148.8a8,8,0,0,0-1.48,7.06,107.21,107.21,0,0,0,10.88,26.25,8,8,0,0,0,6,3.93l23.72,2.64q1.49,1.56,3,3L70,215.46a8,8,0,0,0,3.94,6,107.71,107.71,0,0,0,26.25,10.87,8,8,0,0,0,7.06-1.49L125.84,216q2.16.06,4.32,0l18.64,14.92a8,8,0,0,0,7.06,1.48,107.21,107.21,0,0,0,26.25-10.88,8,8,0,0,0,3.93-6l2.64-23.72q1.56-1.48,3-3L215.46,186a8,8,0,0,0,6-3.94,107.71,107.71,0,0,0,10.87-26.25,8,8,0,0,0-1.49-7.06Zm-16.1-6.5a73.93,73.93,0,0,1,0,8.68,8,8,0,0,0,1.74,5.48l14.19,17.73a91.57,91.57,0,0,1-6.23,15L187,173.11a8,8,0,0,0-5.1,2.64,74.11,74.11,0,0,1-6.14,6.14,8,8,0,0,0-2.64,5.1l-2.51,22.58a91.32,91.32,0,0,1-15,6.23l-17.74-14.19a8,8,0,0,0-5-1.75h-.48a73.93,73.93,0,0,1-8.68,0,8,8,0,0,0-5.48,1.74L100.45,215.8a91.57,91.57,0,0,1-15-6.23L82.89,187a8,8,0,0,0-2.64-5.1,74.11,74.11,0,0,1-6.14-6.14,8,8,0,0,0-5.1-2.64L46.43,170.6a91.32,91.32,0,0,1-6.23-15l14.19-17.74a8,8,0,0,0,1.74-5.48,73.93,73.93,0,0,1,0-8.68,8,8,0,0,0-1.74-5.48L40.2,100.45a91.57,91.57,0,0,1,6.23-15L69,82.89a8,8,0,0,0,5.1-2.64,74.11,74.11,0,0,1,6.14-6.14A8,8,0,0,0,82.89,69L85.4,46.43a91.32,91.32,0,0,1,15-6.23l17.74,14.19a8,8,0,0,0,5.48,1.74,73.93,73.93,0,0,1,8.68,0,8,8,0,0,0,5.48-1.74L155.55,40.2a91.57,91.57,0,0,1,15,6.23L173.11,69a8,8,0,0,0,2.64,5.1,74.11,74.11,0,0,1,6.14,6.14,8,8,0,0,0,5.1,2.64l22.58,2.51a91.32,91.32,0,0,1,6.23,15l-14.19,17.74A8,8,0,0,0,199.87,123.66Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Settings</h2>
      <p class="card-description">Configure site settings and preferences</p>
      <span class="coming-soon-badge">Coming Soon</span>
    </div>
  </div>
  <div class="dashboard-card dashboard-card--disabled">
    <div class="card-icon">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="32"
        height="32"
        fill="currentColor"
        viewBox="0 0 256 256"
      >
        <path
          d="M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"
        />
      </svg>
    </div>
    <div class="card-content">
      <h2>Content</h2>
      <p class="card-description">Manage site content and pages</p>
      <span class="coming-soon-badge">Coming Soon</span>
    </div>
  </div>
</div>

<style lang="scss">
  // Admin dashboard: one card per area of the admin app.

  h1 {
    margin-block-end: var(--space-m);
  }

  .dashboard-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
    gap: var(--space-s);
  }

  .dashboard-card {
    background: var(--color-surface);
    border: 1px solid var(--color-line);
    border-radius: var(--border-radius-md);
    padding: var(--space-s);
    transition:
      border-color 0.2s,
      box-shadow 0.2s;
    cursor: pointer;
    text-decoration: none;
    color: inherit;
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    position: relative;

    &:hover:not(&--disabled) {
      border-color: var(--color-primary);
      box-shadow: var(--shadow-raised);
    }

    &--disabled {
      background: transparent;
      border-style: dashed;
      border-color: var(--color-line-strong);
      cursor: not-allowed;
    }
  }

  .card-icon {
    color: var(--color-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    background: var(--color-primary-soft);
    border-radius: calc(var(--border-radius-md) - 2px);

    svg {
      width: 1.5rem;
      height: 1.5rem;
    }
  }

  .dashboard-card--disabled .card-icon {
    background: var(--color-sand);
    color: var(--color-ink-soft);
  }

  .card-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-2xs);

    h2 {
      font-size: var(--step-1);
      color: var(--color-ink);
      margin: 0;
    }
  }

  .card-description {
    font-size: var(--step--1);
    color: var(--color-ink-soft);
    margin: 0;
    line-height: 1.5;
  }

  .card-stats {
    display: flex;
    flex-direction: column;
    gap: var(--space-3xs);
    margin-block-start: auto;
    padding-block-start: var(--space-xs);
    border-top: 1px solid var(--color-line);
  }

  .stat-item {
    font-size: var(--step--1);
    color: var(--color-ink-soft);

    strong {
      color: var(--color-ink);
      font-weight: var(--font-weight-boldest);
      font-size: var(--step-1);
    }
  }

  .coming-soon-badge {
    align-self: flex-start;
    background: var(--color-sand);
    color: var(--color-ink);
    padding: 0.2em 0.8em;
    border-radius: 999px;
    font-size: var(--step--2);
    font-weight: var(--font-weight-semibold);
    margin-top: auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .dashboard-card {
      transition: none;
    }
  }
</style>
