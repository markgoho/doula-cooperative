/** A non-2xx API response. `body` is the parsed JSON error body, when there was one. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `API request failed with status ${status}`;
    super(message);
  }
}
