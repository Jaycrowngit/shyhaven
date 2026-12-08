export type ApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'guard_failed'
  | 'rate_limited'
  | 'unavailable';

/** A failure from the SkyHaven API. `message` is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly status = 400,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/**
 * For API routes that aren't live yet: resolves to null on a 404, so a page can say "coming soon" instead of failing.
 * Every other error still throws. Use it only on list routes, where 404 can only mean the route is missing.
 */
export async function ifLive<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (e) {
    if (isApiError(e) && e.code === 'not_found') return null;
    throw e;
  }
}
