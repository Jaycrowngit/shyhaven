import 'server-only';
import { headers } from 'next/headers';
import { API_INTERNAL_KEY, API_URL } from '../config';
import type { SkyHavenApi } from './contract';
import { ApiError, type ApiErrorCode } from './errors';
import {
  type ApiBooking,
  type ApiCard,
  type ApiInspection,
  type ApiListingDetail,
  type ApiMaintenance,
  type ApiOwnListing,
  type ApiSearchPage,
  toBooking,
  toInspection,
  toListingDetail,
  toListingSummary,
  toMaintenanceRequest,
  toOwnListing,
  toSearchResult,
} from './from-api';

/** Four rows of three on large screens, as with the sample homes. */
const SEARCH_PAGE_SIZE = 12;

/**
 * The real SkyHaven API over HTTP (`/v1`, Developer Blueprint section 08).
 * Server-side only: tokens come from httpOnly cookies and never reach the browser.
 *
 * Expected error body from the API: `{ code, message, fields? }`.
 */

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

const STATUS_CODES: Record<number, ApiErrorCode> = {
  400: 'validation',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  422: 'guard_failed',
  429: 'rate_limited',
};

/**
 * The visitor's IP and browser, for the API's per-visitor rate limits and audit logs. Without this every request
 * would look like it came from this server. Only sent with the shared key, which the API checks.
 */
async function visitorHeaders(): Promise<Record<string, string>> {
  if (!API_INTERNAL_KEY) return {};
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || '';
  const userAgent = h.get('user-agent') ?? '';
  return {
    'X-Internal-Key': API_INTERNAL_KEY,
    ...(ip ? { 'X-Client-IP': ip } : {}),
    ...(userAgent ? { 'X-Client-User-Agent': userAgent.slice(0, 300) } : {}),
  };
}

async function request<T>(
  method: Method,
  path: string,
  opts: {
    token?: string;
    body?: unknown;
    query?: Record<string, string | number | undefined>;
    headers?: Record<string, string>;
    /** Sign-in, sign-up and reset calls: forward the visitor (calls with a token always do). */
    visitor?: boolean;
  } = {},
): Promise<T> {
  const url = new URL(`${API_URL}${path}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  // Never for public cached reads: they run outside any request, where headers() isn't available.
  const visitor = opts.visitor || opts.token ? await visitorHeaders() : {};

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
        ...visitor,
        ...opts.headers,
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError('unavailable', 'SkyHaven is having trouble right now. Please try again.', 503);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = (data?.code as ApiErrorCode) ?? STATUS_CODES[res.status] ?? 'unavailable';
    const message = typeof data?.message === 'string' ? data.message : 'Something went wrong. Please try again.';
    throw new ApiError(code, message, res.status, data?.fields);
  }
  return data as T;
}

const get = <T>(path: string, opts?: Parameters<typeof request>[2]) => request<T>('GET', path, opts);
const post = <T>(path: string, opts?: Parameters<typeof request>[2]) => request<T>('POST', path, opts);

export const httpApi: SkyHavenApi = {
  startSignup: (body) => post('/auth/signup', { body, visitor: true }),
  resendSignupCode: (signupId) => post('/auth/signup/resend', { body: { signupId }, visitor: true }),
  completeSignup: (body) => post('/auth/signup/verify', { body, visitor: true }),
  login: (body) => post('/auth/login', { body, visitor: true }),
  requestPasswordReset: (body) => post('/auth/password/forgot', { body, visitor: true }),
  verifyPasswordReset: (body) => post('/auth/password/verify', { body, visitor: true }),
  completePasswordReset: (body) => post('/auth/password/reset', { body, visitor: true }),
  requestOtp: (body) => post('/auth/otp/request', { body, visitor: true }),
  verifyOtp: (body) => post('/auth/otp/verify', { body, visitor: true }),
  refresh: (refreshToken) => post('/auth/refresh', { body: { refreshToken }, visitor: true }),
  logout: (token) => post('/auth/logout', { token }),
  me: (token) => get('/me', { token }),
  updateProfile: (token, body) => request('PATCH', '/me', { token, body }),
  setEmail: (token, body) => post('/me/email', { token, body }),
  photoUploadUrl: (token, contentType) => post('/me/photo/upload-url', { token, body: { contentType } }),
  setPhoto: (token, key) => request('PUT', '/me/photo', { token, body: { key } }),
  removePhoto: (token) => request('DELETE', '/me/photo', { token }),
  changePassword: async (token, body) => {
    await post('/me/password', { token, body });
  },
  deleteAccount: (token) => request('DELETE', '/me', { token }),

  searchListings: async ({ q, city, type, minBeds, maxRent, sort, cursor }) =>
    toSearchResult(
      await get<ApiSearchPage>('/search/listings', {
        query: { q, city, type, minBedrooms: minBeds, maxRent: maxRent ? maxRent * 100 : undefined, sort, cursor, limit: SEARCH_PAGE_SIZE },
      }),
    ),
  getListing: async (slug) => {
    try {
      return toListingDetail(await get<ApiListingDetail>(`/listings/${encodeURIComponent(slug)}`));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'not_found') return null;
      throw e;
    }
  },
  inspectionSlots: (listingId) => get(`/listings/${listingId}/inspection-slots`),
  cities: () => get('/search/cities'),

  savedListings: async (token) => (await get<ApiCard[]>('/me/saved-listings', { token })).map(toListingSummary),
  setSaved: (token, listingId, saved) => request(saved ? 'POST' : 'DELETE', `/listings/${listingId}/save`, { token }),
  requestInspection: (token, { listingId, slotAt }) => post(`/listings/${listingId}/inspections`, { token, body: { slotAt } }),
  myInspections: async (token) => (await get<ApiInspection[]>('/me/inspections', { token })).map(toInspection),
  createBooking: (token, body) => post('/bookings', { token, body }),
  initPayment: (token, bookingId, idempotencyKey) =>
    post<{ reference: string; authorizationUrl: string | null }>('/payments/init', { token, body: { bookingId }, headers: { 'Idempotency-Key': idempotencyKey } }).then(
      (p) => {
        if (!p.authorizationUrl) throw new ApiError('conflict', 'This payment has already been made or has ended. Refresh to see your booking.', 409);
        return { reference: p.reference, checkoutUrl: p.authorizationUrl };
      },
    ),
  verifyPayment: (token, reference) => post(`/payments/${encodeURIComponent(reference)}/verify`, { token }),
  myBookings: async (token) => (await get<ApiBooking[]>('/bookings', { token })).map(toBooking),
  getBooking: async (token, bookingId) => toBooking(await get<ApiBooking>(`/bookings/${bookingId}`, { token })),
  confirmMoveIn: (token, bookingId) => post(`/bookings/${bookingId}/confirm-move-in`, { token }),
  openDispute: (token, bookingId, body) => post(`/bookings/${bookingId}/disputes`, { token, body }),
  myMaintenance: async (token) => (await get<ApiMaintenance[]>('/me/maintenance', { token })).map(toMaintenanceRequest),
  requestMaintenance: async (token, bookingId, body) => toMaintenanceRequest(await post<ApiMaintenance>(`/bookings/${bookingId}/maintenance`, { token, body })),
  cancelMaintenance: async (token, requestId) => {
    await post(`/maintenance/${requestId}/cancel`, { token });
  },

  landlordProfile: (token) => get('/landlord/profile', { token }),
  startKyc: (token) => post('/kyc/sessions', { token }),
  banks: () => get('/payout-accounts/banks'),
  savePayoutAccount: (token, body) => post('/payout-accounts', { token, body }),
  currentPolicy: (kind) => get('/policies/current', { query: { kind } }),
  acceptPolicy: (token, policyVersionId) => post(`/policies/${policyVersionId}/accept`, { token }),
  myListings: async (token) => {
    // The API returns 50 at a time; the dashboard lists them all.
    const all: ApiOwnListing[] = [];
    let cursor: string | undefined;
    do {
      const page = await get<{ items: ApiOwnListing[]; nextCursor: string | null }>('/me/listings', { token, query: { limit: 50, cursor } });
      all.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor && all.length < 500);
    return all.map(toOwnListing);
  },
  myListing: async (token, listingId) => toOwnListing(await get<ApiOwnListing>(`/me/listings/${listingId}`, { token })),
  createListing: (token, body) => post('/listings', { token, body }),
  updateListing: (token, listingId, body) => request('PATCH', `/listings/${listingId}`, { token, body }),
  submitListing: (token, listingId) => post(`/listings/${listingId}/submit`, { token }),
  setListingPaused: (token, listingId, paused) => post(`/listings/${listingId}/${paused ? 'pause' : 'resume'}`, { token }),
  landlordMoney: (token) => get('/landlord/money', { token }),
  landlordInspections: async (token) =>
    (await get<(ApiInspection & { tenantFirstName: string })[]>('/landlord/inspections', { token })).map((i) => ({
      ...toInspection(i),
      tenantFirstName: i.tenantFirstName,
    })),
  respondToInspection: async (token, inspectionId, decision) => {
    const i = await post<ApiInspection & { tenantFirstName: string }>(
      `/landlord/inspections/${encodeURIComponent(inspectionId)}/${decision === 'no_show' ? 'no-show' : decision}`,
      { token },
    );
    return { ...toInspection(i), tenantFirstName: i.tenantFirstName };
  },
  landlordPayouts: (token) => get('/landlord/payouts', { token }),
};
