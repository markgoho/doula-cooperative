import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ReferralPortalSettings } from '../api-types/admin-settings-api.types';
import { settingsApi } from '../api/settings-api';
import { fakeRequest } from '../testing/fake-request';
import ReferralPortalSwitch from './ReferralPortalSwitch.svelte';

const path = '/api/admin/settings/referral-portal';

describe('ReferralPortalSwitch', () => {
  it('shows a loading status until the settings arrive', async () => {
    setup({ load: new Promise<ReferralPortalSettings>(() => undefined) });

    expect(screen.getByRole('status')).toHaveTextContent('Loading switch...');
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('shows an off switch that was never changed', async () => {
    setup({ load: { v2Enabled: false } });

    const toggle = await screen.findByRole('switch', {
      name: 'Referral Portal v2',
      checked: false,
    });
    expect(toggle).toHaveTextContent('Off');
    expect(screen.getByText('Never changed (off by default)')).toBeVisible();
  });

  it('shows an on switch with when it was last updated', async () => {
    setup({ load: { v2Enabled: true, updatedAt: '2026-06-01T15:04:05Z' } });

    expect(await screen.findByRole('switch', { checked: true })).toHaveTextContent('On');
    expect(
      screen.getByText(/^Last updated Jun 1, 2026, \d{1,2}:\d{2}:\d{2}\s[AP]M$/),
    ).toBeVisible();
  });

  it('explains a load failure and hides the switch', async () => {
    setup({ load: new Error('boom') });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the switch. Refresh to try again.',
    );
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('turns the switch on', async () => {
    const { user, request } = setup({
      load: { v2Enabled: false },
      save: { v2Enabled: true, updatedAt: '2026-06-02T10:00:00Z', updatedBy: 'admin-1' },
    });

    await user.click(await screen.findByRole('switch', { checked: false }));

    expect(await screen.findByRole('switch', { checked: true })).toHaveTextContent('On');
    expect(request).toHaveBeenCalledWith('PATCH', path, { v2Enabled: true });
    expect(screen.getByText(/^Last updated Jun 2, 2026/)).toBeVisible();
  });

  it('keeps the switch as it was when saving fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user } = setup({ load: { v2Enabled: true }, save: new Error('boom') });

    await user.click(await screen.findByRole('switch', { checked: true }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the switch. Please try again.',
    );
    const toggle = screen.getByRole('switch', { checked: true });
    expect(toggle).toBeEnabled();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});

function setup({
  load,
  save,
}: {
  load: ReferralPortalSettings | Error | Promise<ReferralPortalSettings>;
  save?: ReferralPortalSettings | Error;
}) {
  const request = fakeRequest({
    [`GET ${path}`]: load instanceof Promise ? () => load : load,
    ...(save === undefined ? {} : { [`PATCH ${path}`]: save }),
  });
  render(ReferralPortalSwitch, { api: settingsApi(request) });
  const user = userEvent.setup();
  return { user, request };
}
