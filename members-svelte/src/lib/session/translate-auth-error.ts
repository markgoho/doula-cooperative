import { AUTH_ERROR_MESSAGES } from './auth-error-messages';

/** Logs a Firebase Auth failure and returns an Error with a user-facing message. */
export function translateAuthError(
  error: unknown,
  method: string,
  context: Record<string, unknown> = {},
): Error {
  const errorCode = (error as { code?: string }).code ?? 'auth/unknown-error';
  console.error(`Auth ${method} failed:`, {
    errorCode,
    error: error instanceof Error ? error.message : String(error),
    ...context,
  });
  return new Error(AUTH_ERROR_MESSAGES[errorCode] ?? AUTH_ERROR_MESSAGES['auth/unknown-error'], {
    cause: error,
  });
}
