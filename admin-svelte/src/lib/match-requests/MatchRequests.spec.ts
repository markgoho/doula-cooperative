import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/api-error';
import { matchRequestsApi } from '../api/match-requests-api';
import { fakeRequest } from '../testing/fake-request';
import type { MatchRequest } from '../types/admin.types';
import MatchRequests from './MatchRequests.svelte';

const LIST = 'GET /api/admin/match-requests?limit=100&offset=0&status=all';

const mockRequests: MatchRequest[] = [
  {
    id: 'request-1',
    name: 'Jane Doe',
    email: 'jane@example.com',
    phone: '555-1234',
    zipcode: '12345',
    estimatedDueDate: { month: '04', day: '20', year: '2025' },
    services: ['birth-doula', 'postpartum-doula', 'lactation-support', 'childbirth-classes'],
    birthLocation: 'Hospital',
    otherInfo: '',
    insurance: [],
    submitted: '2024-12-01T10:00:00.000Z',
    sent: false,
  },
  {
    id: 'request-2',
    name: 'Ana Smith',
    email: 'ana@example.com',
    phone: '555-5678',
    zipcode: '54321',
    estimatedDueDate: { month: '03', day: '15', year: '2025' },
    services: ['postpartum-doula'],
    birthLocation: '',
    otherInfo: '',
    insurance: [],
    submitted: '2024-11-25T14:30:00.000Z',
    sent: true,
  },
  {
    id: 'request-3',
    name: 'Zoe Undated',
    email: 'zoe@example.com',
    phone: '555-0000',
    zipcode: '11111',
    estimatedDueDate: { month: '', day: '', year: '' },
    services: [],
    birthLocation: '',
    otherInfo: '',
    insurance: [],
    submitted: '2024-11-20T14:30:00.000Z',
    sent: true,
  },
];

describe('MatchRequests', () => {
  it('shows the heading and request counts', async () => {
    setup({ requests: mockRequests });

    expect(screen.getByRole('heading', { name: 'Match Requests', level: 1 })).toBeVisible();
    expect(await screen.findByText('3')).toBeVisible();
    expect(screen.getByText('Total Requests')).toBeVisible();
    expect(screen.getByText('1')).toBeVisible();
    expect(screen.getByText('2')).toBeVisible();
  });

  it('shows loading state while requests load', () => {
    setup({ list: () => new Promise(() => {}) });

    expect(screen.getByText('Loading match requests...')).toBeVisible();
  });

  it('shows an alert when requests fail to load', async () => {
    setup({ list: new ApiError(500, { error: 'Internal server error' }) });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load match requests. Please try again.',
    );
  });

  it('shows an empty state', async () => {
    setup({ requests: [] });

    expect(await screen.findByText('No match requests found')).toBeVisible();
  });

  it('shows each request with status, contact, due date and services', async () => {
    setup({ requests: mockRequests });

    const row = await findRowFor('Jane Doe');
    expect(within(row).getByText('Pending')).toBeVisible();
    expect(within(row).getByRole('link', { name: 'jane@example.com' })).toHaveAttribute(
      'href',
      'mailto:jane@example.com',
    );
    expect(within(row).getByRole('link', { name: '555-1234' })).toHaveAttribute(
      'href',
      'tel:555-1234',
    );
    expect(within(row).getByText('Apr 20, 2025')).toBeVisible();
    expect(within(row).getByText('Birth')).toBeVisible();
    expect(within(row).getByText('Lactation')).toBeVisible();
    expect(within(row).queryByText('Classes')).not.toBeInTheDocument();
    expect(within(row).getByText('+1')).toBeVisible();
    expect(within(row).getByRole('link', { name: 'View match request details' })).toHaveAttribute(
      'href',
      '/match-requests/request-1',
    );
    expect(within(await findRowFor('Zoe Undated')).getByText('—')).toBeVisible();
  });

  it('lists newest first, and sorts by due date with undated requests last', async () => {
    const { user } = setup({ requests: mockRequests });
    await screen.findByRole('table');

    expect(names()).toEqual(['Jane Doe', 'Ana Smith', 'Zoe Undated']);

    const dueDateHeader = screen.getByRole('columnheader', { name: 'Due Date' });
    await user.click(dueDateHeader);
    expect(dueDateHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(names()).toEqual(['Ana Smith', 'Jane Doe', 'Zoe Undated']);

    await user.click(screen.getByRole('columnheader', { name: /Name/ }));
    expect(names()).toEqual(['Ana Smith', 'Jane Doe', 'Zoe Undated']);
    await user.click(screen.getByRole('columnheader', { name: /Name/ }));
    expect(names()).toEqual(['Zoe Undated', 'Jane Doe', 'Ana Smith']);
  });
});

async function findRowFor(name: string): Promise<HTMLElement> {
  const row = (await screen.findByText(name)).closest('tr');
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

function setup({ requests = [], list }: { requests?: MatchRequest[]; list?: unknown } = {}) {
  const pendingCount = requests.filter((request) => !request.sent).length;
  const request = fakeRequest({
    [LIST]: list ?? {
      requests,
      total: requests.length,
      pendingCount,
      processedCount: requests.length - pendingCount,
    },
  });
  render(MatchRequests, { api: matchRequestsApi(request) });
  const user = userEvent.setup();
  return { user };
}
