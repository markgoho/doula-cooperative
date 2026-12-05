import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { matchRequestsApi } from '../api/match-requests-api';
import { fakeRequest } from '../testing/fake-request';
import type { MatchRequestDetail as MatchRequestDetailData } from '../types/admin.types';
import MatchRequestDetail from './MatchRequestDetail.svelte';

const DETAIL = 'GET /api/admin/match-requests/request-123';
const UPDATE = 'PATCH /api/admin/match-requests/request-123';

const baseMatchRequest: MatchRequestDetailData = {
  id: 'request-123',
  name: 'Jane Requester',
  phone: '555-1234',
  email: 'jane@example.com',
  zipcode: '12345',
  estimatedDueDate: { month: '03', day: '15', year: '2026' },
  services: ['postpartum-doula'],
  birthLocation: '',
  otherInfo: '',
  insurance: [],
  submitted: '2026-03-01T09:00:00.000Z',
  sent: true,
  responses: { members: [], legacy: [] },
};

const mixedResponses: MatchRequestDetailData['responses'] = {
  members: [
    {
      memberUid: 'member-outreach',
      memberName: 'Oscar Outreach',
      outreachSentAt: '2026-03-01T10:00:00.000Z',
      outcome: 'hired',
      outcomeUpdatedAt: '2026-03-04T10:00:00.000Z',
    },
    {
      memberUid: 'member-offline',
      memberName: 'Olive Offline',
      outcome: 'not_a_fit',
      outcomeUpdatedAt: '2026-03-05T10:00:00.000Z',
      offlineResponse: {
        recordedByName: 'Cora Coordinator',
        recordedAt: '2026-03-03T10:00:00.000Z',
      },
    },
    {
      memberUid: 'member-quiet',
      memberName: '',
      outreachSentAt: '2026-03-02T10:00:00.000Z',
    },
  ],
  legacy: [
    {
      displayName: 'Lena Legacy',
      recordedByName: 'Cora Coordinator',
      recordedAt: '2026-03-06T10:00:00.000Z',
    },
  ],
};

describe('MatchRequestDetail', () => {
  it('shows loading state', () => {
    setup({ get: () => new Promise(() => {}) });

    expect(screen.getByText('Loading match request...')).toBeVisible();
  });

  it('shows error state', async () => {
    setup({ get: new ApiError(404, { error: 'Not found' }) });

    expect(
      await screen.findByText('Failed to load match request details. Please try again.'),
    ).toBeVisible();
  });

  it('shows contact details, due date and notes for non-birth support', async () => {
    setup({
      matchRequest: { ...baseMatchRequest, otherInfo: 'Twins!', recaptchaScore: 0.7 },
    });

    expect(await screen.findByRole('heading', { name: 'Jane Requester', level: 1 })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Contact & Timeline' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Birth Details' })).not.toBeInTheDocument();
    expect(screen.getByText('Postpartum doula support')).toBeVisible();
    expect(screen.getByRole('link', { name: 'jane@example.com' })).toHaveAttribute(
      'href',
      'mailto:jane@example.com',
    );
    expect(screen.getByRole('link', { name: '12345' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/12345',
    );
    expect(screen.getByText('March 15, 2026')).toBeVisible();
    expect(screen.getByText('0.7')).toBeVisible();
    expect(screen.getByText('Twins!')).toBeVisible();
  });

  it('shows birth details in their own card for birth support', async () => {
    setup({
      matchRequest: {
        ...baseMatchRequest,
        services: ['birth-doula'],
        birthLocation: 'Hospital',
        estimatedDueDate: { month: '', day: '', year: '' },
        insurance: ['Blue Cross'],
      },
    });

    expect(await screen.findByRole('heading', { name: 'Birth Details' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Contact Details' })).toBeVisible();
    expect(screen.getByText('Hospital')).toBeVisible();
    expect(screen.getByText('Not provided')).toBeVisible();
    expect(screen.getByText('N/A')).toBeVisible();
    expect(screen.getByText('No additional information provided')).toBeVisible();
    expect(screen.getByText('Blue Cross')).toBeVisible();
  });

  it('marks a pending request processed after confirmation', async () => {
    const { user, request } = setup({ matchRequest: { ...baseMatchRequest, sent: false } });

    await user.click(await screen.findByRole('button', { name: 'Mark as Processed' }));
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(/Are you sure you want to mark this match request as processed/),
    ).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Mark as Processed' }));

    expect(await screen.findByText('Match request marked as processed')).toBeVisible();
    expect(request).toHaveBeenCalledWith('PATCH', '/api/admin/match-requests/request-123', {
      sent: true,
    });
  });

  it('marks a processed request pending after confirmation', async () => {
    const { user, request } = setup();

    await user.click(await screen.findByRole('button', { name: 'Mark as Pending' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as Pending' }),
    );

    expect(await screen.findByText('Match request marked as pending')).toBeVisible();
    expect(request).toHaveBeenCalledWith('PATCH', '/api/admin/match-requests/request-123', {
      sent: false,
    });
  });

  it('shows an error when the status update fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user } = setup({ patch: new ApiError(500, null) });

    await user.click(await screen.findByRole('button', { name: 'Mark as Pending' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as Pending' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to update match request status.',
    );
  });

  describe('responses', () => {
    it('shows an empty state when there are no responses', async () => {
      setup();

      expect(await screen.findByRole('heading', { name: 'Responses', level: 2 })).toBeVisible();
      expect(screen.getByText('No responses yet')).toBeVisible();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('shows Outreach, Offline Responses, and Referral Outcomes for mixed responses', async () => {
      setup({ matchRequest: { ...baseMatchRequest, responses: mixedResponses } });

      const outreachRow = await findRowFor('Oscar Outreach');
      expect(within(outreachRow).getByRole('link', { name: 'Oscar Outreach' })).toHaveAttribute(
        'href',
        '/members/member-outreach',
      );
      expect(within(outreachRow).getByText(/Outreach/, { selector: 'td span' })).toBeVisible();
      expect(within(outreachRow).getByText('Hired')).toBeVisible();
      expect(within(outreachRow).getByText(/Updated/)).toBeVisible();

      const offlineRow = await findRowFor('Olive Offline');
      expect(
        within(offlineRow).getByText(/Offline Response recorded by Cora Coordinator/),
      ).toBeVisible();
      expect(within(offlineRow).getByText('Not a fit')).toBeVisible();

      const quietRow = await findRowFor('Unknown member');
      expect(within(quietRow).getByText('No outcome yet')).toBeVisible();
      expect(within(quietRow).queryByText(/Updated/)).not.toBeInTheDocument();

      const legacyRow = await findRowFor('Lena Legacy');
      expect(within(legacyRow).getByText('Not yet migrated')).toBeVisible();
      expect(within(legacyRow).queryByRole('link')).not.toBeInTheDocument();
      expect(
        within(legacyRow).getByText(/Offline Response recorded by Cora Coordinator/),
      ).toBeVisible();
      expect(within(legacyRow).getByText('No outcome yet')).toBeVisible();
    });

    it('shows the Referral Outcome a Referral Coordinator recorded for a Legacy Membership', async () => {
      setup({
        matchRequest: {
          ...baseMatchRequest,
          responses: {
            members: [],
            legacy: [
              {
                displayName: 'Lena Legacy',
                recordedByName: 'Cora Coordinator',
                recordedAt: '2026-03-06T10:00:00.000Z',
                outcome: 'hired',
                outcomeUpdatedAt: '2026-03-08T10:00:00.000Z',
              },
            ],
          },
        },
      });

      const legacyRow = await findRowFor('Lena Legacy');
      expect(within(legacyRow).getByText('Hired')).toBeVisible();
      expect(within(legacyRow).getByText(/Recorded by a Referral Coordinator/)).toBeVisible();
    });

    it('marks each response time with a machine-readable datetime', async () => {
      setup({ matchRequest: { ...baseMatchRequest, responses: mixedResponses } });

      const outreachTime = (await findRowFor('Oscar Outreach')).querySelector(
        'time[datetime="2026-03-01T10:00:00.000Z"]',
      );
      expect(outreachTime).not.toBeNull();
    });
  });
});

async function findRowFor(name: string): Promise<HTMLElement> {
  const header = await screen.findByRole('rowheader', { name: new RegExp(name) });
  const row = header.closest('tr');
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

function setup({
  matchRequest = baseMatchRequest,
  get,
  patch,
}: { matchRequest?: MatchRequestDetailData; get?: unknown; patch?: unknown } = {}) {
  const request = fakeRequest({
    [DETAIL]: get ?? matchRequest,
    [UPDATE]: patch ?? { success: true },
  });
  render(MatchRequestDetail, { api: matchRequestsApi(request), id: matchRequest.id });
  const user = userEvent.setup();
  return { user, request };
}
