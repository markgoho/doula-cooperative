import { ApiError } from './api-error';
import type { Request } from './request';

/** Returns the current ID token, or null when signed out (then requests go without one). */
export type TokenSource = () => Promise<string | null>;

/**
 * The real Request: same-origin `/api` (Vite proxies it in dev, Hosting rewrites
 * it in prod) with `Authorization: Bearer <ID token>`. A 401 calls onUnauthorized
 * (sign out, go to /sign-in) and rejects so the caller stops. A network failure
 * rejects with an ApiError of status 0.
 */
export function httpRequest(
  fetchFn: typeof fetch,
  token: TokenSource,
  onUnauthorized: () => void,
): Request {
  return async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    let idToken: string | null = null;
    try {
      idToken = await token();
    } catch (error) {
      // Proceed without a token; the server answers 401, handled below.
      console.error('Failed to acquire auth token for request:', { path, error });
    }
    if (idToken) headers['Authorization'] = `Bearer ${idToken}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response: Response;
    try {
      response = await fetchFn(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      throw new ApiError(0, null, { cause: error });
    }

    if (response.status === 401) {
      onUnauthorized();
      throw new ApiError(401, null);
    }
    if (!response.ok) {
      const errorBody: unknown = await response.json().catch(() => null);
      throw new ApiError(response.status, errorBody);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  };
}
