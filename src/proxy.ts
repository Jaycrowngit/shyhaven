import { NextResponse, type NextRequest } from 'next/server';
import type { Role } from '@/lib/domain';
import { destinationFor, PORTAL_HOME, portalOf, portalOfPath } from '@/lib/portal';

/**
 * Runs before the dashboards and the marketing pages render.
 *
 * Dashboards (/tenant, /landlord):
 * 1. Optimistic guard: no session cookies at all means straight to sign-in (pages still check properly via the DAL).
 * 2. If the 15-minute access token has expired but the refresh token is still valid, rotate both
 *    here, because Server Components can't set cookies while rendering.
 * 3. Optimistic role guard: the wrong dashboard redirects to the account's own one (see `otherPortalHome`).
 *
 * Marketing pages (/, /homes, /about, ...): a signed-in visitor goes to their dashboard instead, so the app never
 * shows them the marketing site. A tenant opening a shared listing link lands on the same home in their dashboard
 * (see `destinationFor`). A visitor whose session has ended just sees the page.
 */
const ACCESS = 'sh_at';
const REFRESH = 'sh_rt';
const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';
const COOKIE = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };

interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export async function proxy(request: NextRequest) {
  return portalOfPath(request.nextUrl.pathname) ? dashboard(request) : marketing(request);
}

async function dashboard(request: NextRequest) {
  const access = request.cookies.get(ACCESS)?.value;
  const refresh = request.cookies.get(REFRESH)?.value;

  if (!access && !refresh) return signIn(request);

  if (!access && refresh) {
    const tokens = await refreshTokens(request, refresh);
    if (tokens === 'rejected') {
      // A rejected refresh token (expired, or reused and revoked) ends the session.
      const response = signIn(request);
      response.cookies.delete(REFRESH);
      return response;
    }
    if (tokens) {
      // Forward the new access token to this render, and store both for the browser.
      request.cookies.set(ACCESS, tokens.accessToken);
      const elsewhere = otherPortalHome(request, tokens.accessToken);
      return withSession(elsewhere ? NextResponse.redirect(elsewhere) : NextResponse.next({ request }), tokens);
    }
    // API unreachable: let the page render and show its own error state.
  }

  const elsewhere = access ? otherPortalHome(request, access) : null;
  return elsewhere ? NextResponse.redirect(elsewhere) : NextResponse.next();
}

async function marketing(request: NextRequest) {
  const access = request.cookies.get(ACCESS)?.value;
  const refresh = request.cookies.get(REFRESH)?.value;
  const here = request.nextUrl.pathname + request.nextUrl.search;
  const toDashboard = (roles: Role[]) => new URL(destinationFor({ roles }, here), request.url);

  const roles = access ? liveRoles(access) : null;
  if (roles) return NextResponse.redirect(toDashboard(roles));

  if (refresh) {
    const tokens = await refreshTokens(request, refresh);
    const refreshed = tokens && tokens !== 'rejected' ? liveRoles(tokens.accessToken) : null;
    if (tokens && tokens !== 'rejected' && refreshed) return withSession(NextResponse.redirect(toDashboard(refreshed)), tokens);
    if (tokens === 'rejected') {
      // The session has ended: show the page as to anyone else, and forget the dead token.
      const response = NextResponse.next();
      response.cookies.delete(REFRESH);
      return response;
    }
  }
  return NextResponse.next();
}

function signIn(request: NextRequest) {
  const url = new URL('/sign-in', request.url);
  url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}

function withSession(response: NextResponse, tokens: Tokens) {
  response.cookies.set(ACCESS, tokens.accessToken, { ...COOKIE, maxAge: tokens.expiresIn });
  response.cookies.set(REFRESH, tokens.refreshToken, { ...COOKIE, maxAge: 30 * 24 * 3600 });
  return response;
}

type Refreshed = Tokens | 'rejected' | null;

/**
 * Refreshes in flight or just finished, by refresh token. A page load fires several requests at once (the page,
 * prefetches, other tabs), all carrying the same expired session; they share one call to the API, because the API
 * rotates the token on every use and an old one coming back later reads as theft.
 */
const inFlight = new Map<string, Promise<Refreshed>>();
const SHARE_FOR_MS = 10_000;

/** New tokens; 'rejected' when the API refuses the refresh token; null when the API can't be reached. */
function refreshTokens(request: NextRequest, refreshToken: string): Promise<Refreshed> {
  const shared = inFlight.get(refreshToken);
  if (shared) return shared;
  const call = callRefresh(request, refreshToken);
  inFlight.set(refreshToken, call);
  void call.finally(() => setTimeout(() => inFlight.delete(refreshToken), SHARE_FOR_MS));
  return call;
}

async function callRefresh(request: NextRequest, refreshToken: string): Promise<Refreshed> {
  try {
    const internalKey = process.env.API_INTERNAL_KEY;
    const visitorIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const userAgent = request.headers.get('user-agent');
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // The visitor, not this server, for the API's rate limits and session records (see lib/api/http.ts).
        ...(internalKey
          ? {
              'X-Internal-Key': internalKey,
              ...(visitorIp ? { 'X-Client-IP': visitorIp } : {}),
              ...(userAgent ? { 'X-Client-User-Agent': userAgent.slice(0, 300) } : {}),
            }
          : {}),
      },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) return (await res.json()) as Tokens;
    // 4xx: the token is no good. 429 and 5xx: try again later, so keep the session.
    return res.status >= 400 && res.status < 500 && res.status !== 429 ? 'rejected' : null;
  } catch {
    return null;
  }
}

/**
 * Optimistic role guard: a tenant opening /landlord/… (or a landlord opening /tenant/…) goes to their own dashboard
 * before anything renders. Reads the roles claim of the API's access token without verifying it, which is fine for
 * a redirect: every page and action still checks the role properly through the DAL, and the API checks the token.
 * Tokens without a readable roles claim (such as the sample data's) are left to the DAL.
 */
function otherPortalHome(request: NextRequest, accessToken: string): URL | null {
  const roles = claims(accessToken)?.roles ?? null;
  const target = portalOfPath(request.nextUrl.pathname);
  if (!roles || !target) return null;
  const own = portalOf({ roles });
  return own === target ? null : new URL(PORTAL_HOME[own], request.url);
}

/** The roles of an access token that hasn't expired, or null. Unverified: used only to pick a redirect. */
function liveRoles(token: string): Role[] | null {
  const c = claims(token);
  if (!c?.roles) return null;
  return typeof c.exp === 'number' && c.exp * 1000 <= Date.now() ? null : c.roles;
}

function claims(token: string): { roles?: Role[]; exp?: number } | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const c = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { roles?: unknown; exp?: unknown };
    return {
      roles: Array.isArray(c.roles) ? (c.roles as Role[]) : undefined,
      exp: typeof c.exp === 'number' ? c.exp : undefined,
    };
  } catch {
    return null;
  }
}

export const config = {
  matcher: [
    '/tenant/:path*',
    '/landlord/:path*',
    // The marketing site: signed-in visitors go to their dashboard instead.
    '/',
    '/homes/:path*',
    '/about',
    '/how-it-works',
    '/landlords',
    '/trust-and-safety',
  ],
};
