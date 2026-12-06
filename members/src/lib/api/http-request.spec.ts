import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import { httpRequest } from './http-request';

describe('httpRequest', () => {
  it('sends the ID token and JSON body, and parses the JSON reply', async () => {
    const { request, fetchFn } = setup({ response: Response.json({ ok: true }) });

    const result = await request('PATCH', '/api/members/u1/name', { name: 'Ana' });

    expect(result).toEqual({ ok: true });
    const [path, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe('/api/members/u1/name');
    expect(init.method).toBe('PATCH');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer id-token',
      'Content-Type': 'application/json',
    });
    expect(init.body).toBe(JSON.stringify({ name: 'Ana' }));
  });

  it('sends no Authorization header when signed out', async () => {
    const { request, fetchFn } = setup({ token: null, response: Response.json({}) });

    await request('GET', '/api/members/u1');

    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('signs out on 401 and rejects', async () => {
    const { request, onUnauthorized } = setup({ response: new Response(null, { status: 401 }) });

    await expect(request('GET', '/api/members/u1')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('rejects with the server error message for other failures', async () => {
    const { request, onUnauthorized } = setup({
      response: Response.json({ error: 'Member not found' }, { status: 404 }),
    });

    await expect(request('GET', '/api/profiles/x')).rejects.toMatchObject({
      status: 404,
      message: 'Member not found',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('rejects with status 0 when the network fails', async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const request = httpRequest(fetchFn, async () => 'id-token', vi.fn());

    await expect(request('GET', '/api/members/u1')).rejects.toMatchObject({ status: 0 });
  });

  it('proceeds without a token when token acquisition fails', async () => {
    const fetchFn = vi.fn(async () => Response.json({}));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const request = httpRequest(
      fetchFn,
      async () => {
        throw new Error('token revoked');
      },
      vi.fn(),
    );

    await request('GET', '/api/members/u1');

    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('resolves undefined for an empty reply', async () => {
    const { request } = setup({ response: new Response(null, { status: 204 }) });

    await expect(request('DELETE', '/api/profiles/x')).resolves.toBeUndefined();
  });
});

function setup({ response, token = 'id-token' }: { response: Response; token?: string | null }) {
  const fetchFn = vi.fn(async () => response);
  const onUnauthorized = vi.fn();
  const request = httpRequest(fetchFn, async () => token, onUnauthorized);
  return { request, fetchFn, onUnauthorized };
}
