import type { ListMessagesResponse, Message } from '../types/admin.types';
import type { Request } from './request';

const BASE_URL = '/api/admin/messages';

export type MessageStatusFilter = 'pending' | 'processed' | 'all';

export interface MessagesApi {
  list(
    limit?: number,
    offset?: number,
    status?: MessageStatusFilter,
  ): Promise<ListMessagesResponse>;
  get(id: string): Promise<Message>;
  /** `wasSent` true marks the message processed (handled); false marks it pending. */
  updateStatus(id: string, wasSent: boolean): Promise<{ success: boolean }>;
}

export function messagesApi(request: Request): MessagesApi {
  return {
    list: (limit = 50, offset = 0, status = 'all') => {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        status,
      });
      return request('GET', `${BASE_URL}?${params}`);
    },
    get: (id) => request('GET', `${BASE_URL}/${encodeURIComponent(id)}`),
    updateStatus: (id, wasSent) =>
      request('PATCH', `${BASE_URL}/${encodeURIComponent(id)}`, { sent: wasSent }),
  };
}
