import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { ApiUnclaimedProfileResponse } from '../api-types/admin-unclaimed-profiles-api.types';
import { ApiError } from '../api/api-error';
import { unclaimedApi } from '../api/unclaimed-api';
import { fakeRequest } from '../testing/fake-request';
import UnclaimedProfileDetail from './UnclaimedProfileDetail.svelte';

const PROFILE_PATH = '/api/admin/unclaimed-profiles/test@example.com';
const DRAFT_WARNING =
  'Profile was set to draft, but the site rebuild did not trigger. The change may not appear immediately.';

describe('UnclaimedProfileDetail', () => {
  it('shows the loading state', () => {
    setup({ get: () => new Promise(() => {}) });

    expect(screen.getByText('Loading details...')).toBeVisible();
  });

  it('shows the profile', async () => {
    setup({ profile: { name: 'Jane Doula' } });

    expect(screen.getByRole('heading', { name: 'Legacy Membership Details' })).toBeVisible();
    expect(await screen.findByText('Jane Doula')).toBeVisible();
    expect(screen.getByText('test@example.com')).toBeVisible();
  });

  it('shows the error when loading fails', async () => {
    silenceConsoleErrors();
    setup({ get: new ApiError(404, { error: 'Unclaimed profile not found' }) });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load unclaimed profile details. Please try again.',
    );
    expect(
      screen.queryByRole('heading', { name: 'Legacy Membership Information' }),
    ).not.toBeInTheDocument();
  });

  it('links the public doula profile when there is one', async () => {
    setup({ profile: { slug: 'jane-doula' } });

    expect(await screen.findByRole('link', { name: 'View Profile' })).toHaveAttribute(
      'href',
      'https://doulacooperative.com/doulas/jane-doula',
    );
  });

  it('shows "No" when there is no public doula profile', async () => {
    setup({ profile: { slug: undefined } });

    expect(await screen.findByText('No')).toBeVisible();
  });

  it('shows the membership dates', async () => {
    setup({
      profile: {
        subscriptionStart: '2024-01-15T12:00:00',
        lastPayment: '2024-02-15T12:00:00',
        nextPayment: '2024-03-15T12:00:00',
      },
    });

    expect(await screen.findByText('Jan 15, 2024')).toBeVisible();
    expect(screen.getByText('Feb 15, 2024')).toBeVisible();
    expect(screen.getByText('Mar 15, 2024')).toBeVisible();
  });

  it('shows a dash when payment dates are missing', async () => {
    setup({ profile: { lastPayment: undefined, nextPayment: undefined } });

    expect((await screen.findByText('Last Payment:')).nextElementSibling).toHaveTextContent('—');
    expect(screen.getByText('Next Payment:').nextElementSibling).toHaveTextContent('—');
  });

  describe('set profile to draft', () => {
    it('is offered only when there is a public doula profile', async () => {
      setup({ profile: { slug: undefined } });
      await screen.findByText('Legacy Membership Information');

      expect(
        screen.queryByRole('button', { name: 'Set Profile to Draft' }),
      ).not.toBeInTheDocument();
    });

    it('drafts the profile after confirmation', async () => {
      const { user, request } = setup();

      await user.click(await screen.findByRole('button', { name: 'Set Profile to Draft' }));
      await user.click(screen.getByRole('button', { name: 'Set to Draft' }));

      expect(await screen.findByRole('status')).toHaveTextContent(
        'Profile jane-doula was set to draft.',
      );
      expect(request).toHaveBeenCalledWith('POST', `${PROFILE_PATH}/draft`, {});
    });

    it('shows the rebuild warning when the draft succeeds with one', async () => {
      const { user } = setup({
        draft: { success: true, slug: 'jane-doula', warning: DRAFT_WARNING },
      });

      await user.click(await screen.findByRole('button', { name: 'Set Profile to Draft' }));
      await user.click(screen.getByRole('button', { name: 'Set to Draft' }));

      expect(await screen.findByText(DRAFT_WARNING)).toBeVisible();
    });

    it('shows an error when the draft fails', async () => {
      silenceConsoleErrors();
      const { user } = setup({ draft: new ApiError(500, { error: 'Failed to draft profile' }) });

      await user.click(await screen.findByRole('button', { name: 'Set Profile to Draft' }));
      await user.click(screen.getByRole('button', { name: 'Set to Draft' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Failed to set profile to draft.');
    });

    it('does nothing when the dialog is cancelled', async () => {
      const { user, request } = setup();

      await user.click(await screen.findByRole('button', { name: 'Set Profile to Draft' }));
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('button', { name: 'Set to Draft' })).not.toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Set Profile to Draft' })).toBeVisible();
      expect(request).not.toHaveBeenCalledWith('POST', `${PROFILE_PATH}/draft`, {});
    });

    it('shows progress while the draft runs', async () => {
      const { user } = setup({ draft: () => new Promise(() => {}) });

      await user.click(await screen.findByRole('button', { name: 'Set Profile to Draft' }));
      await user.click(screen.getByRole('button', { name: 'Set to Draft' }));

      const processing = screen.getAllByRole('button', { name: 'Processing...' });
      expect(processing.length).toBeGreaterThan(0);
      for (const button of processing) expect(button).toBeDisabled();
    });
  });

  describe('delete', () => {
    it('deletes after confirmation and goes back to the list', async () => {
      const { user, request, onDeleted } = setup();

      await user.click(await screen.findByRole('button', { name: 'Delete Profile' }));
      expect(
        screen.getByText(
          'This will remove the unclaimed profile, unsubscribe from the newsletter, and permanently delete the public doula profile.',
        ),
      ).toBeVisible();
      await user.click(
        screen.getAllByRole('button', { name: 'Delete Profile' }).find((b) => b.closest('dialog'))!,
      );

      expect(request).toHaveBeenCalledWith('DELETE', PROFILE_PATH);
      expect(onDeleted).toHaveBeenCalledOnce();
    });

    it('shows an error and stays when the delete fails', async () => {
      silenceConsoleErrors();
      const { user, onDeleted } = setup({
        remove: new ApiError(500, { error: 'Failed to delete profile' }),
      });

      await user.click(await screen.findByRole('button', { name: 'Delete Profile' }));
      await user.click(
        screen.getAllByRole('button', { name: 'Delete Profile' }).find((b) => b.closest('dialog'))!,
      );

      expect(await screen.findByRole('alert')).toHaveTextContent('Failed to delete profile.');
      expect(onDeleted).not.toHaveBeenCalled();
    });
  });

  describe('update email', () => {
    it('opens and cancels the form', async () => {
      const { user } = setup();

      await user.click(await screen.findByRole('button', { name: 'Update Email' }));
      expect(screen.getByLabelText('New Email Address')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Confirm Update' })).toBeDisabled();

      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByLabelText('New Email Address')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Update Email' })).toBeVisible();
    });

    it('updates the email and goes to the new address', async () => {
      const { user, request, onEmailUpdated } = setup();

      await user.click(await screen.findByRole('button', { name: 'Update Email' }));
      await user.type(screen.getByLabelText('New Email Address'), 'updated@example.com');
      await user.click(screen.getByRole('button', { name: 'Confirm Update' }));

      expect(request).toHaveBeenCalledWith('PATCH', PROFILE_PATH, {
        newEmail: 'updated@example.com',
      });
      expect(await screen.findByRole('status')).toHaveTextContent(
        'Email updated to updated@example.com',
      );
      expect(onEmailUpdated).toHaveBeenCalledWith('updated@example.com');
    });

    it('shows an error and stays when the update fails', async () => {
      silenceConsoleErrors();
      const { user, onEmailUpdated } = setup({
        patch: new ApiError(500, { error: 'Failed to update email' }),
      });

      await user.click(await screen.findByRole('button', { name: 'Update Email' }));
      await user.type(screen.getByLabelText('New Email Address'), 'updated@example.com');
      await user.click(screen.getByRole('button', { name: 'Confirm Update' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Failed to update email.');
      expect(onEmailUpdated).not.toHaveBeenCalled();
    });
  });
});

function setup({
  profile = {},
  get,
  draft = { success: true, slug: 'jane-doula' },
  remove = { success: true },
  patch = { success: true },
}: {
  profile?: Partial<ApiUnclaimedProfileResponse>;
  get?: unknown;
  draft?: unknown;
  remove?: unknown;
  patch?: unknown;
} = {}) {
  const response: ApiUnclaimedProfileResponse = {
    email: 'test@example.com',
    name: 'Test User',
    slug: 'jane-doula',
    subscriptionStart: '2024-01-01T12:00:00',
    lastPayment: '2024-01-01T12:00:00',
    nextPayment: '2025-01-01T12:00:00',
    ...profile,
  };
  const request = fakeRequest({
    [`GET ${PROFILE_PATH}`]: get ?? response,
    [`POST ${PROFILE_PATH}/draft`]: draft,
    [`DELETE ${PROFILE_PATH}`]: remove,
    [`PATCH ${PROFILE_PATH}`]: patch,
  });
  const onDeleted = vi.fn();
  const onEmailUpdated = vi.fn();
  render(UnclaimedProfileDetail, {
    api: unclaimedApi(request),
    email: 'test@example.com',
    onDeleted,
    onEmailUpdated,
  });
  const user = userEvent.setup();
  return { user, request, onDeleted, onEmailUpdated };
}

function silenceConsoleErrors() {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => spy.mockRestore());
}
