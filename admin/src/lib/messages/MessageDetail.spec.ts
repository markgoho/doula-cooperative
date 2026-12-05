import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/api-error';
import { messagesApi } from '../api/messages-api';
import { fakeRequest } from '../testing/fake-request';
import type { Message } from '../types/admin.types';
import MessageDetail from './MessageDetail.svelte';

const mockMessage: Message = {
  id: '123',
  contactName: 'John Doe',
  email: 'john@example.com',
  message: 'I need a doula.',
  submitted: '2023-05-01T10:00:00.000Z',
  sent: false,
  recaptchaScore: 0.9,
};

describe('MessageDetail', () => {
  it('displays message details', async () => {
    setup();

    expect(await screen.findByRole('heading', { name: 'Message Details', level: 1 })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Contact Details', level: 2 })).toBeVisible();
    expect(screen.getByText('John Doe')).toBeVisible();
    expect(screen.getByRole('link', { name: 'john@example.com' })).toHaveAttribute(
      'href',
      'mailto:john@example.com',
    );
    expect(screen.getByRole('heading', { name: 'Message', level: 2 })).toBeVisible();
    expect(screen.getByText('I need a doula.')).toBeVisible();
    expect(screen.getByText('0.9')).toBeVisible();
    expect(screen.getByText('Pending')).toBeVisible();
  });

  it('shows N/A when there is no reCAPTCHA score', async () => {
    setup({ message: { ...mockMessage, recaptchaScore: undefined } });

    expect(await screen.findByText('N/A')).toBeVisible();
  });

  it('shows loading state', () => {
    setup({ get: () => new Promise(() => {}) });

    expect(screen.getByText('Loading message details...')).toBeVisible();
  });

  it('shows error state', async () => {
    setup({ get: new ApiError(404, { error: 'Message not found' }) });

    expect(
      await screen.findByText('Failed to load message details. Please try again.'),
    ).toBeVisible();
  });

  it('shows "Mark as Processed" button when message is pending', async () => {
    setup({ message: { ...mockMessage, sent: false } });

    expect(await screen.findByRole('button', { name: 'Mark as Processed' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Mark as Pending' })).not.toBeInTheDocument();
  });

  it('shows "Mark as Pending" button when message is processed', async () => {
    setup({ message: { ...mockMessage, sent: true } });

    expect(await screen.findByRole('button', { name: 'Mark as Pending' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Mark as Processed' })).not.toBeInTheDocument();
  });

  it('marks the message processed after confirmation', async () => {
    const { user, request } = setup();

    await user.click(await screen.findByRole('button', { name: 'Mark as Processed' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeVisible();
    expect(
      within(dialog).getByText(/Are you sure you want to mark this message as processed/),
    ).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Mark as Processed' }));

    expect(await screen.findByText('Message marked as processed')).toBeVisible();
    expect(request).toHaveBeenCalledWith('PATCH', '/api/admin/messages/123', { sent: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('marks a processed message pending after confirmation', async () => {
    const { user, request } = setup({ message: { ...mockMessage, sent: true } });

    await user.click(await screen.findByRole('button', { name: 'Mark as Pending' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Mark as Pending' }));

    expect(await screen.findByText('Message marked as pending')).toBeVisible();
    expect(request).toHaveBeenCalledWith('PATCH', '/api/admin/messages/123', { sent: false });
  });

  it('does nothing when the confirmation is cancelled', async () => {
    const { user, request } = setup();

    await user.click(await screen.findByRole('button', { name: 'Mark as Processed' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalledWith('PATCH', expect.anything(), expect.anything());
  });

  it('shows an error when the status update fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user } = setup({ patch: new ApiError(500, null) });

    await user.click(await screen.findByRole('button', { name: 'Mark as Processed' }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark as Processed' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to update message status.');
  });
});

function setup({
  message = mockMessage,
  get,
  patch,
}: { message?: Message; get?: unknown; patch?: unknown } = {}) {
  const request = fakeRequest({
    'GET /api/admin/messages/123': get ?? message,
    'PATCH /api/admin/messages/123': patch ?? { success: true },
  });
  render(MessageDetail, { api: messagesApi(request), id: '123' });
  const user = userEvent.setup();
  return { user, request };
}
