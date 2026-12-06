import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { referralsApi } from '../api/referrals-api';
import { fakeRequest } from '../testing/fake-request';
import type { ReferralDetail } from './referral.types';
import ReferralOutreachComposer from './ReferralOutreachComposer.svelte';

const OUTREACH = 'POST /api/members/user-1/referrals/req-1/outreach';
const SENDER = { name: 'Dana Doula', email: 'dana@example.com' };
const SENT = {
  outreach: { sentAt: '2026-11-20T15:30:00.000Z' },
  contact: { fullName: 'Maya Lopez', email: 'maya@example.com', phone: '555-0100' },
  copySent: true,
};

const REFERRAL: ReferralDetail = {
  id: 'req-1',
  firstName: 'Maya',
  zipcode: '11215',
  area: 'Brooklyn, NY',
  prefersSpanish: false,
  responseCount: 0,
  estimatedDueDate: { month: '4', day: '12', year: '2027' },
  services: ['birth-doula'],
  birthLocation: '',
  otherInfo: '',
  insurance: [],
  submitted: '2026-11-18T10:00:00.000Z',
  isOpen: true,
  hiredBadge: false,
};

function setup({ send = SENT }: { send?: unknown } = {}) {
  const request = fakeRequest({ [OUTREACH]: send });
  const onSent = vi.fn();
  const view = render(ReferralOutreachComposer, {
    api: referralsApi(request, 'user-1'),
    referral: REFERRAL,
    sender: SENDER,
    onSent,
  });
  const user = userEvent.setup();
  return { user, onSent, rerender: view.rerender };
}

describe('ReferralOutreachComposer', () => {
  it('reports the sent Outreach with the message as sent', async () => {
    const { user, onSent } = setup();
    const message = screen.getByRole('textbox', { name: 'Message to Maya' });
    await user.clear(message);
    await user.type(message, 'Hello Maya');
    await user.click(screen.getByRole('button', { name: 'Send Outreach' }));

    expect(onSent).toHaveBeenCalledWith({ ...SENT, message: 'Hello Maya' });
  });

  it("shows the server's reason when a send fails, without reporting it", async () => {
    const { user, onSent } = setup({
      send: new ApiError(502, { error: "Your message wasn't sent, and nothing was shared." }),
    });
    await user.click(screen.getByRole('button', { name: 'Send Outreach' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Your message wasn't sent, and nothing was shared.",
    );
    expect(onSent).not.toHaveBeenCalled();
  });

  it('keeps your draft when a refreshed copy of the same Referral arrives', async () => {
    const { user, rerender } = setup();
    const message = screen.getByRole('textbox', { name: 'Message to Maya' });
    await user.type(message, ' P.S.');

    await rerender({ referral: { ...REFERRAL, responseCount: 2 } });

    expect((message as HTMLTextAreaElement).value).toMatch(/ P\.S\.$/);
  });
});
