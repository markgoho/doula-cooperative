import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { messagesApi } from '../api/messages-api';
import { ApiError } from '../api/api-error';
import { fakeRequest } from '../testing/fake-request';
import type { Message } from '../types/admin.types';
import Messages from './Messages.svelte';

const LIST = 'GET /api/admin/messages?limit=100&offset=0&status=all';

const mockMessages: Message[] = [
  {
    id: '1',
    contactName: 'Alice Smith',
    email: 'alice@example.com',
    message: 'Hello',
    submitted: '2023-01-01T10:00:00.000Z',
    sent: false,
  },
  {
    id: '2',
    contactName: 'Bob Jones',
    email: 'bob@example.com',
    message: 'Hi there',
    submitted: '2023-01-02T12:00:00.000Z',
    sent: true,
  },
];

describe('Messages', () => {
  it('displays the page title', () => {
    setup();

    expect(screen.getByRole('heading', { name: 'Messages', level: 1 })).toBeVisible();
  });

  it('displays message statistics', async () => {
    setup({ total: 10, pendingCount: 4, processedCount: 6 });

    expect(await screen.findByText('10')).toBeVisible();
    expect(screen.getByText('Total Messages')).toBeVisible();
    expect(screen.getByText('Pending')).toBeVisible();
    expect(screen.getByText('4')).toBeVisible();
    expect(screen.getByText('Processed')).toBeVisible();
    expect(screen.getByText('6')).toBeVisible();
  });

  it('displays loading state while messages load', () => {
    setup({ list: () => new Promise(() => {}) });

    expect(screen.getByText('Loading messages...')).toBeVisible();
  });

  it('displays a table with messages and their status', async () => {
    setup({ messages: mockMessages });

    expect(await screen.findByRole('table')).toBeVisible();
    const aliceRow = rowFor('Alice Smith');
    expect(within(aliceRow).getByText('Pending')).toBeVisible();
    expect(within(aliceRow).getByRole('link', { name: 'alice@example.com' })).toHaveAttribute(
      'href',
      'mailto:alice@example.com',
    );
    expect(within(rowFor('Bob Jones')).getByText('Processed')).toBeVisible();
  });

  it('displays empty state', async () => {
    setup({ messages: [] });

    expect(await screen.findByText('No messages found.')).toBeVisible();
  });

  it('shows an alert when messages fail to load', async () => {
    setup({ list: new ApiError(500, { error: 'Internal server error' }) });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load messages. Please try again.',
    );
  });

  it('links to message detail, newest first', async () => {
    setup({ messages: mockMessages });

    const links = await screen.findAllByRole('link', { name: 'View message details' });
    expect(links[0]).toHaveAttribute('href', '/messages/2');
    expect(links[1]).toHaveAttribute('href', '/messages/1');
  });

  it('sorts by name when the Name header is clicked', async () => {
    const { user } = setup({ messages: mockMessages });
    const nameHeader = await screen.findByRole('columnheader', { name: 'Name' });

    await user.click(nameHeader);

    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual(['Alice Smith', 'Bob Jones']);
    await user.click(nameHeader);
    expect(names()).toEqual(['Bob Jones', 'Alice Smith']);
  });
});

function rowFor(name: string): HTMLElement {
  const row = screen.getByText(name).closest('tr');
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

function names(): string[] {
  // Name is the second cell of each body row.
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[1]?.textContent ?? '');
}

function setup({
  messages = [],
  total = 0,
  pendingCount = 0,
  processedCount = 0,
  list,
}: {
  messages?: Message[];
  total?: number;
  pendingCount?: number;
  processedCount?: number;
  list?: unknown;
} = {}) {
  const request = fakeRequest({
    [LIST]: list ?? { messages, total, pendingCount, processedCount },
  });
  render(Messages, { api: messagesApi(request) });
  const user = userEvent.setup();
  return { user, request };
}
