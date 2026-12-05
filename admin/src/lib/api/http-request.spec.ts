import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import { httpRequest } from './http-request';

describe('httpRequest', () => {
  it('sends the ID token and JSON body, and parses the JSON reply', async () => {
    const { request, fetchFn } = setup({ response: Response.json({ ok: true }) });

    const result = await request('PATCH', '/api/admin/messages/m1', { sent: true });

    expect(result).toEqual({ ok: true });
    const [path, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe('/api/admin/messages/m1');
    expect(init.method).toBe('PATCH');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer id-token',
      'Content-Type': 'application/json',
    });
    expect(init.body).toBe(JSON.stringify({ sent: true }));
  });

  it('sends no Authorization header when signed out', async () => {
    const { request, fetchFn } = setup({ token: null, response: Response.json({}) });

    await request('GET', '/api/admin/members');

    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('signs out on 401 and rejects', async () => {
    const { request, onUnauthorized } = setup({ response: new Response(null, { status: 401 }) });

    await expect(request('GET', '/api/admin/members')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('rejects with the server error message for other failures', async () => {
    const { request, onUnauthorized } = setup({
      response: Response.json({ error: 'Member not found' }, { status: 404 }),
    });

    await expect(request('GET', '/api/admin/members/x')).rejects.toMatchObject({
      status: 404,
      message: 'Member not found',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('resolves undefined for an empty reply', async () => {
    const { request } = setup({ response: new Response(null, { status: 204 }) });

    await expect(request('DELETE', '/api/admin/members/x')).resolves.toBeUndefined();
  });
});

function setup({ response, token = 'id-token' }: { response: Response; token?: string | null }) {
  const fetchFn = vi.fn(async () => response);
  const onUnauthorized = vi.fn();
  const request = httpRequest(fetchFn, async () => token, onUnauthorized);
  return { request, fetchFn, onUnauthorized };
}
