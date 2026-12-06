import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { referralsApi } from '../api/referrals-api';
import { fakeRequest } from '../testing/fake-request';
import type { ReferralCoordinatorView } from './referral.types';
import ReferralResponsesPanel from './ReferralResponsesPanel.svelte';

const DOULAS = 'GET /api/members/user-1/referral-doulas';
const DELETE_BEA = 'DELETE /api/members/user-1/referrals/req-1/offline-responses/member/member-b';

const COORDINATOR: ReferralCoordinatorView = {
  responses: [],
  offlineResponses: [
    {
      kind: 'member',
      id: 'member-b',
      displayName: 'Bea Doula',
      recordedAt: '2026-11-20T15:30:00.000Z',
      recordedByName: '',
      canDelete: true,
    },
  ],
  canRecordOfflineResponses: true,
};

function setup({ coordinator = COORDINATOR }: { coordinator?: ReferralCoordinatorView } = {}) {
  const request = fakeRequest({
    [DOULAS]: { doulas: [{ kind: 'member', id: 'member-a', displayName: 'Ana Doula' }] },
    [DELETE_BEA]: undefined,
  });
  const onChanged = vi.fn();
  const view = render(ReferralResponsesPanel, {
    api: referralsApi(request, 'user-1'),
    referralId: 'req-1',
    coordinator,
    onChanged,
  });
  const user = userEvent.setup();
  const doulaLoads = () => request.mock.calls.filter(([m, p]) => `${m} ${p}` === DOULAS).length;
  return { user, onChanged, doulaLoads, rerender: view.rerender };
}

describe('ReferralResponsesPanel', () => {
  it('reports a deleted Offline Response so the pane can refresh', async () => {
    const { user, onChanged } = setup();
    await user.click(screen.getByRole('button', { name: 'Delete Offline Response for Bea Doula' }));

    expect(await screen.findByText('Deleted the Offline Response for Bea Doula.')).toBeVisible();
    expect(onChanged).toHaveBeenCalledOnce();
  });

  it('names an unnamed recorder as a Referral Coordinator', () => {
    setup();
    const list = screen.getByRole('list', { name: 'Offline Responses' });
    expect(within(list).getByRole('listitem')).toHaveTextContent('by a Referral Coordinator');
  });

  it('keeps the loaded doulas when a refreshed Coordinator view arrives', async () => {
    const { doulaLoads, rerender } = setup();
    await screen.findByRole('combobox', { name: 'Find a doula' });

    await rerender({ coordinator: { ...COORDINATOR, offlineResponses: [] } });

    expect(await screen.findByText('No Offline Responses recorded')).toBeVisible();
    expect(doulaLoads()).toBe(1);
  });
});
