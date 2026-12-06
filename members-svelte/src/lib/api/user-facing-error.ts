import { ApiError } from './api-error';

/** A message for one status: fixed, or picked from the error (undefined falls through to the fallback). */
export type StatusMessage = string | ((error: ApiError) => string | undefined);

export const TIMEOUT_MESSAGE = 'Request timed out. Please check your connection and try again.';
export const NETWORK_MESSAGE = 'Unable to connect. Check your network and try again.';

/**
 * Turns a failed API call into an Error with a message for the member: the
 * entry for its status in `messages`, else `fallback`. The original is the cause.
 */
export function userFacingError(
  error: unknown,
  messages: Partial<Record<number, StatusMessage>>,
  fallback: string,
): Error {
  if (error instanceof ApiError) {
    const entry = messages[error.status];
    const message = typeof entry === 'function' ? entry(error) : entry;
    if (message) return new Error(message, { cause: error });
  }
  return new Error(fallback, { cause: error });
}
