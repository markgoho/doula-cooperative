import { vi } from 'vitest';
import type { Request } from '../api/request';

/**
 * A Request that answers from a table keyed by `"METHOD /path"`. A value that is a
 * function is called with the body; an Error value rejects. Unlisted calls reject loudly.
 */
export function fakeRequest(routes: Record<string, unknown> = {}) {
  return vi.fn(async (method: string, path: string, body?: unknown) => {
    const key = `${method} ${path}`;
    if (!(key in routes)) throw new Error(`fakeRequest: unexpected ${key}`);
    const answer = routes[key];
    if (answer instanceof Error) throw answer;
    return typeof answer === 'function' ? (answer as (b: unknown) => unknown)(body) : answer;
  }) as unknown as Request & ReturnType<typeof vi.fn>;
}
