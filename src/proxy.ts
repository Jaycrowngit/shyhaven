import { NextResponse, type NextRequest } from 'next/server';
import type { Role } from '@/lib/domain';
import { PORTAL_HOME, portalOf, portalOfPath } from '@/lib/portal';

/**
 * Runs before the tenant and landlord dashboards render.
 * 1. Optimistic guard: no session cookies at all means straight to sign-in (pages still check properly via the DAL).
 * 2. If the 15-minute access token has expired but the refresh token is still valid, rotate both
 *    here, because Server Components can't set cookies while rendering.
 * 3. Optimistic role guard: the wrong dashboard redirects to the account's own one (see `otherPortalHome`).
 */
const ACCESS = 'sh_at';
const REFRESH = 'sh_rt';
const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

export async function proxy(request: NextRequest) {
  const access = request.cookies.get(ACCESS)?.value;
  const refresh = request.cookies.get(REFRESH)?.value;

  if (!access && !refresh) {
    const url = new URL('/sign-in', request.url);
    url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (!access && refresh) {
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
        body: JSON.stringify({ refreshToken: refresh }),
        signal: AbortSignal.timeout(5_000),
      });
      if (res.ok) {
        const tokens = (await res.json()) as { accessToken: string; refreshToken: string; expiresIn: number };
        // Forward the new access token to this render, and store both for the browser.
        request.cookies.set(ACCESS, tokens.accessToken);
        const elsewhere = otherPortalHome(request, tokens.accessToken);
        const response = elsewhere ? NextResponse.redirect(elsewhere) : NextResponse.next({ request });
        const opts = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
        response.cookies.set(ACCESS, tokens.accessToken, { ...opts, maxAge: tokens.expiresIn });
        response.cookies.set(REFRESH, tokens.refreshToken, { ...opts, maxAge: 30 * 24 * 3600 });
        return response;
      }
      // A rejected refresh token (expired, or reused and revoked) ends the session.
      const url = new URL('/sign-in', request.url);
      url.searchParams.set('next', request.nextUrl.pathname);
      const response = NextResponse.redirect(url);
      response.cookies.delete(REFRESH);
      return response;
    } catch {
      // API unreachable: let the page render and show its own error state.
    }
  }

  const elsewhere = access ? otherPortalHome(request, access) : null;
  return elsewhere ? NextResponse.redirect(elsewhere) : NextResponse.next();
}

/**
 * Optimistic role guard: a tenant opening /landlord/… (or a landlord opening /tenant/…) goes to their own dashboard
 * before anything renders. Reads the roles claim of the API's access token without verifying it, which is fine for
 * a redirect: every page and action still checks the role properly through the DAL, and the API checks the token.
 * Tokens without a readable roles claim (such as the sample data's) are left to the DAL.
 */
function otherPortalHome(request: NextRequest, accessToken: string): URL | null {
  const roles = rolesClaim(accessToken);
  const target = portalOfPath(request.nextUrl.pathname);
  if (!roles || !target) return null;
  const own = portalOf({ roles });
  return own === target ? null : new URL(PORTAL_HOME[own], request.url);
}

function rolesClaim(token: string): Role[] | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { roles?: unknown };
    return Array.isArray(claims.roles) ? (claims.roles as Role[]) : null;
  } catch {
    return null;
  }
}

export const config = {
  matcher: ['/tenant/:path*', '/landlord/:path*'],
};
