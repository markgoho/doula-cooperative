import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { UnclaimedProfile } from '../types/admin.types';
import UnclaimedProfilesTable from './UnclaimedProfilesTable.svelte';

describe('UnclaimedProfilesTable', () => {
  describe('sorting', () => {
    it('sorts by next payment, latest first, by default', () => {
      setup({
        profiles: [
          createProfile({
            name: 'Early',
            email: 'early@example.com',
            nextPayment: new Date(2025, 0, 1),
          }),
          createProfile({
            name: 'Late',
            email: 'late@example.com',
            nextPayment: new Date(2025, 5, 1),
          }),
        ],
      });

      expect(rowNames()).toEqual(['Late', 'Early']);
    });

    it('sorts by name when the Name header is clicked', async () => {
      const { user } = setup();

      await user.click(screen.getByRole('columnheader', { name: /Name/ }));

      expect(rowNames()).toEqual(['Alice', 'Mike', 'Zoe']);
    });

    it('toggles the direction when the same header is clicked twice', async () => {
      const { user } = setup();
      const nameHeader = screen.getByRole('columnheader', { name: /Name/ });

      await user.click(nameHeader);
      await user.click(nameHeader);

      expect(rowNames()).toEqual(['Zoe', 'Mike', 'Alice']);
    });

    it('sorts by email when the Email header is clicked', async () => {
      const { user } = setup();

      await user.click(screen.getByRole('columnheader', { name: /Email/ }));

      const rows = screen.getAllByRole('row').slice(1);
      expect(within(rows[0]).getByText('alice@example.com')).toBeInTheDocument();
      expect(within(rows[1]).getByText('mike@example.com')).toBeInTheDocument();
      expect(within(rows[2]).getByText('zoe@example.com')).toBeInTheDocument();
    });

    it('puts profiles with a public doula profile first when Has Profile is clicked', async () => {
      const { user } = setup({
        profiles: [
          createProfile({ email: '1@example.com', name: 'No Profile' }),
          createProfile({ email: '2@example.com', name: 'Has Profile', slug: 'has-profile' }),
          createProfile({ email: '3@example.com', name: 'No Profile 2' }),
        ],
      });

      await user.click(screen.getByRole('columnheader', { name: /Has Profile/ }));

      expect(rowNames()[0]).toBe('Has Profile');
      expect(screen.getAllByText('Yes')).toHaveLength(1);
      expect(screen.getAllByText('No')).toHaveLength(2);
    });

    it('shows the sort direction on the active column', async () => {
      const { user } = setup();
      const nameHeader = screen.getByRole('columnheader', { name: /Name/ });

      await user.click(nameHeader);
      expect(nameHeader).toHaveTextContent('↑');

      await user.click(nameHeader);
      expect(nameHeader).toHaveTextContent('↓');
    });
  });

  describe('display', () => {
    it('shows the loading state', () => {
      setup({ loading: true });

      expect(screen.getByText('Loading unclaimed profiles...')).toBeVisible();
    });

    it('shows an error message when loading failed', () => {
      setup({ failed: true });

      expect(
        screen.getByText('Failed to load unclaimed profiles. Please try again.'),
      ).toBeVisible();
    });

    it('shows each profile with its next payment date', () => {
      setup({
        profiles: [
          createProfile({
            name: 'Alice',
            email: 'alice@example.com',
            nextPayment: new Date(2025, 2, 10),
          }),
        ],
      });

      expect(screen.getByText('Alice')).toBeVisible();
      expect(screen.getByText('alice@example.com')).toBeVisible();
      expect(screen.getByText('Mar 10, 2025')).toBeVisible();
    });

    it('shows a dash when there is no next payment date', () => {
      setup({ profiles: [createProfile({ name: 'Alice', email: 'alice@example.com' })] });

      expect(screen.getByText('—')).toBeVisible();
    });

    it('links a public doula profile from its Yes tag', () => {
      setup({ profiles: [createProfile({ slug: 'jane-doula' })] });

      expect(screen.getByRole('link', { name: 'Yes' })).toHaveAttribute(
        'href',
        'https://www.doulacooperative.com/doulas/jane-doula/',
      );
    });

    it('links each profile to its detail page', () => {
      setup({ profiles: [createProfile({ email: 'alice@example.com' })] });

      expect(
        screen.getByRole('link', { name: 'View profile for alice@example.com' }),
      ).toHaveAttribute('href', '/unclaimed/alice@example.com');
    });

    it('shows the empty state when there are no profiles', () => {
      setup({ profiles: [] });

      expect(screen.getByText('No unclaimed profiles found')).toBeVisible();
    });
  });
});

function rowNames(): string[] {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);
}

function createProfile(overrides: Partial<UnclaimedProfile> = {}): UnclaimedProfile {
  return {
    email: 'test@example.com',
    name: 'Test User',
    subscriptionStart: new Date(2024, 0, 15),
    ...overrides,
  };
}

function setup({
  profiles = [
    createProfile({ email: 'zoe@example.com', name: 'Zoe' }),
    createProfile({ email: 'alice@example.com', name: 'Alice' }),
    createProfile({ email: 'mike@example.com', name: 'Mike' }),
  ],
  loading = false,
  failed = false,
}: { profiles?: UnclaimedProfile[]; loading?: boolean; failed?: boolean } = {}) {
  render(UnclaimedProfilesTable, { profiles, loading, failed });
  const user = userEvent.setup();
  return { user };
}
