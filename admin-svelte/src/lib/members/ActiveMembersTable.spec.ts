import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ApiMemberResponse } from '../api-types/api-member-response';
import ActiveMembersTable from './ActiveMembersTable.svelte';

describe('ActiveMembersTable', () => {
  describe('sorting', () => {
    it('sorts by name when the Name header is clicked', async () => {
      const { user } = setup();

      await user.click(screen.getByRole('columnheader', { name: /Name/i }));

      expectRowOrder(['Alice', 'Mike', 'Zoe']);
    });

    it('toggles the sort direction when the same header is clicked twice', async () => {
      const { user } = setup();
      const nameHeader = screen.getByRole('columnheader', { name: /Name/i });

      await user.click(nameHeader);
      await user.click(nameHeader);

      expectRowOrder(['Zoe', 'Mike', 'Alice']);
    });

    it('sorts by email when the Email header is clicked', async () => {
      const { user } = setup();

      await user.click(screen.getByRole('columnheader', { name: /Email/i }));

      expectRowOrder(['alice@example.com', 'mike@example.com', 'zoe@example.com']);
    });

    it('puts active members first when the Membership header is clicked', async () => {
      const { user } = setup({
        members: [
          member({ uid: '1', name: 'Inactive User', membershipActive: false }),
          member({ uid: '2', name: 'Active User', membershipActive: true }),
          member({ uid: '3', name: 'Another Inactive', membershipActive: false }),
        ],
      });

      await user.click(screen.getByRole('columnheader', { name: /Membership/i }));

      const rows = screen.getAllByRole('row');
      expect(within(rows[1]).getByText('Active User')).toBeInTheDocument();
      expect(screen.getAllByText('Active')).toHaveLength(1);
      expect(screen.getAllByText('Inactive')).toHaveLength(2);
    });

    it('sorts by created date, newest first by default and ascending on click', async () => {
      const { user } = setup({
        members: [
          member({ uid: '1', email: 'user1@example.com', createdAt: '2024-06-01T00:00:00.000Z' }),
          member({ uid: '2', email: 'user2@example.com', createdAt: '2024-01-01T00:00:00.000Z' }),
          member({ uid: '3', email: 'user3@example.com', createdAt: '2024-03-01T00:00:00.000Z' }),
        ],
      });

      expectRowOrder(['user1@example.com', 'user3@example.com', 'user2@example.com']);

      await user.click(screen.getByRole('columnheader', { name: /Name/i }));
      await user.click(screen.getByRole('columnheader', { name: /Created/i }));

      expectRowOrder(['user2@example.com', 'user3@example.com', 'user1@example.com']);
    });

    it('puts members without a name first when sorting by name', async () => {
      const { user } = setup({
        members: [
          member({ uid: '1', email: 'no-name@example.com' }),
          member({ uid: '2', name: 'Alice', email: 'alice@example.com' }),
          member({ uid: '3', name: 'Bob', email: 'bob@example.com' }),
        ],
      });

      await user.click(screen.getByRole('columnheader', { name: /Name/i }));

      expectRowOrder(['—', 'Alice', 'Bob']);
    });

    it('shows the sort direction on the active column', async () => {
      const { user } = setup();
      const nameHeader = screen.getByRole('columnheader', { name: /Name/i });

      await user.click(nameHeader);
      expect(nameHeader).toHaveTextContent('↑');
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');

      await user.click(nameHeader);
      expect(nameHeader).toHaveTextContent('↓');
      expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    });
  });

  describe('display', () => {
    it('shows the loading state', () => {
      setup({ loading: true });

      expect(screen.getByText('Loading members...')).toBeVisible();
    });

    it('shows an error message', () => {
      setup({ error: new Error('Something went wrong') });

      expect(screen.getByText('Failed to load members. Please try again.')).toBeVisible();
    });

    it('shows each member with a link to their page', () => {
      setup({
        members: [
          member({
            uid: 'abc',
            name: 'Alice',
            email: 'alice@example.com',
            createdAt: '2024-03-10T12:00:00.000Z',
            membershipActive: true,
          }),
        ],
      });

      const row = screen.getAllByRole('row')[1];
      expect(within(row).getByText('Alice')).toBeVisible();
      expect(within(row).getByText('alice@example.com')).toBeVisible();
      expect(within(row).getByText('Active')).toBeVisible();
      expect(within(row).getByText('Mar 10, 2024')).toBeVisible();
      expect(within(row).getByRole('link', { name: 'View' })).toHaveAttribute(
        'href',
        '/members/abc',
      );
    });

    it('shows an empty state when there are no members', () => {
      setup({ members: [] });

      expect(screen.getByText('No members found')).toBeVisible();
    });
  });
});

function expectRowOrder(texts: string[]) {
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows).toHaveLength(texts.length);
  for (const [index, text] of texts.entries()) {
    expect(within(rows[index]).getByText(text)).toBeInTheDocument();
  }
}

function member(overrides: Partial<ApiMemberResponse> = {}): ApiMemberResponse {
  return {
    uid: 'test-uid-123',
    email: 'test@example.com',
    createdAt: '2024-01-15T00:00:00.000Z',
    isAdmin: false,
    membershipActive: false,
    ...overrides,
  };
}

function setup({
  members = [
    member({ uid: '1', name: 'Zoe', email: 'zoe@example.com' }),
    member({ uid: '2', name: 'Alice', email: 'alice@example.com' }),
    member({ uid: '3', name: 'Mike', email: 'mike@example.com' }),
  ],
  loading = false,
  error,
}: { members?: ApiMemberResponse[]; loading?: boolean; error?: Error } = {}) {
  render(ActiveMembersTable, { members, loading, error });
  const user = userEvent.setup();
  return { user };
}
