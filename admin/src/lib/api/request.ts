// The one HTTP helper every feature API uses. Feature APIs (members-api.ts, …)
// take a Request so tests can pass a fake.

/** Sends a JSON request to a same-origin /api path; resolves to the parsed body (undefined for 204). */
export type Request = <T = unknown>(method: string, path: string, body?: unknown) => Promise<T>;
