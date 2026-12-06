import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { referralsApi } from '../api/referrals-api';
import { fakeRequest } from '../testing/fake-request';
import type { LegacyOutcomeDoula } from './legacy-outcome-doula';
import type { ReferralOutcome } from './referral.types';
import ReferralOutcomeControl from './ReferralOutcomeControl.svelte';

const OUTCOME = '/api/members/user-1/referrals/req-1/outcome';
const LEGACY_OUTCOME =
  '/api/members/user-1/referrals/req-1/offline-responses/legacy/legacy-lee/outcome';

function setup({
  outcome,
  legacyDoula,
}: { outcome?: ReferralOutcome; legacyDoula?: LegacyOutcomeDoula } = {}) {
  const saved = (body: unknown) => ({ ...(body as object), hiredBadge: false });
  const request = fakeRequest({
    [`PUT ${OUTCOME}`]: saved,
    [`DELETE ${OUTCOME}`]: { hiredBadge: false },
    [`PUT ${LEGACY_OUTCOME}`]: saved,
  });
  const onSaved = vi.fn();
  const view = render(ReferralOutcomeControl, {
    api: referralsApi(request, 'user-1'),
    referralId: 'req-1',
    outcome,
    legacyDoula,
    onSaved,
  });
  const user = userEvent.setup();
  return { user, request, onSaved, rerender: view.rerender };
}

describe('ReferralOutcomeControl', () => {
  it('reports each saved Outcome', async () => {
    const { user, onSaved } = setup();
    await user.click(screen.getByRole('button', { name: 'Not a fit' }));

    expect(await screen.findByText('Saved')).toBeVisible();
    expect(onSaved).toHaveBeenCalledWith({ outcome: 'not_a_fit', hiredBadge: false });
  });

  it("records a not-yet-migrated doula's Outcome for them", async () => {
    const { user, request } = setup({ legacyDoula: { id: 'legacy-lee', name: 'Lee Legacy' } });
    const group = screen.getByRole('group', { name: 'Outcome for Lee Legacy' });
    expect(group).toHaveTextContent("They aren't migrated yet");

    await user.click(screen.getByRole('button', { name: 'Hired' }));
    expect(request).toHaveBeenCalledWith('PUT', LEGACY_OUTCOME, { outcome: 'hired' });
  });

  it('follows a new saved Outcome from the pane', async () => {
    const { rerender } = setup({ outcome: 'hired' });
    expect(screen.getByRole('button', { name: 'Hired' })).toHaveAttribute('aria-pressed', 'true');

    await rerender({ outcome: 'not_hired' });

    expect(screen.getByRole('button', { name: 'Not hired' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Hired' })).toHaveAttribute('aria-pressed', 'false');
  });
});
