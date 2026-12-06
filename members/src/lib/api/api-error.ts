/**
 * A failed API call: a non-2xx response, or status 0 when the request never got
 * an answer (network down). `body` is the parsed JSON error body, when there was one.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
    options?: ErrorOptions,
  ) {
    super(ApiError.messageFor(status, body), options);
  }

  /** The body's `error` string, when the server sent one. */
  get serverMessage(): string | undefined {
    const body = this.body;
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return body.error;
    }
    return undefined;
  }

  /** The body's `code`, when the server sent one. */
  get code(): unknown {
    const body = this.body;
    return body && typeof body === 'object' && 'code' in body ? body.code : undefined;
  }

  private static messageFor(status: number, body: unknown): string {
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return body.error;
    }
    return `API request failed with status ${status}`;
  }
}
