import { ApiError } from '../api/api-error';

/**
 * The server's own explanation when it sent one (an `{ error }` body, or a 200
 * carrying `{ error }`), otherwise `fallback`.
 */
export function actionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const { body } = error;
    const hasServerMessage =
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      typeof body.error === 'string';
    return hasServerMessage ? error.message : fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
