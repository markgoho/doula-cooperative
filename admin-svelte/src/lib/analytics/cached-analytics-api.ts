import { analyticsApi, type AnalyticsApi } from '../api/analytics-api';
import type { Request } from '../api/request';

// Replaces Angular's root AnalyticsStateService: revisiting /analytics reuses the
// first answers instead of refetching (top pages calls Pirsch). Keyed by Request
// so each signed-in client (and each test fake) gets its own cache. A failed
// call is forgotten so the next visit retries.
const caches = new WeakMap<Request, AnalyticsApi>();

export function cachedAnalyticsApi(request: Request): AnalyticsApi {
  const existing = caches.get(request);
  if (existing) return existing;

  const api = analyticsApi(request);
  const created: AnalyticsApi = {
    getMemberSignups: memoize(() => api.getMemberSignups()),
    getCostOffsetRate: memoize(() => api.getCostOffsetRate()),
    getMatchRequestLocations: memoize(() => api.getMatchRequestLocations()),
    getTopPages: memoize(() => api.getTopPages()),
  };
  caches.set(request, created);
  return created;
}

function memoize<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | undefined;
  return () => {
    pending ??= load().catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}
