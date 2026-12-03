import type { Role } from './domain';

/**
 * Each account belongs to exactly one dashboard: renters use /tenant, landlords use /landlord.
 * An account is a landlord or a tenant, never both (chosen at sign-up), so nobody can switch sides.
 *
 * Plain functions with no server imports, so `proxy.ts`, server code and tests can all share them.
 */
export type Portal = 'tenant' | 'landlord';

export const PORTAL_HOME: Record<Portal, string> = { tenant: '/tenant', landlord: '/landlord' };

export const PORTAL_LABEL: Record<Portal, string> = { tenant: 'Tenant', landlord: 'Landlord' };

/**
 * The dashboard an account belongs to. Accounts created before the split may still hold both roles;
 * they are landlords, since a landlord's listings and payouts can't be reached any other way.
 */
export function portalOf(user: { roles: readonly Role[] }): Portal {
  return user.roles.includes('landlord') ? 'landlord' : 'tenant';
}

/** Which dashboard a path belongs to, or null for public pages. */
export function portalOfPath(pathname: string): Portal | null {
  for (const portal of ['tenant', 'landlord'] as const) {
    const home = PORTAL_HOME[portal];
    if (pathname === home || pathname.startsWith(`${home}/`) || pathname.startsWith(`${home}?`)) return portal;
  }
  return null;
}

/**
 * Where to send someone after they sign in: always somewhere in their own dashboard, never the marketing site.
 * - `next` inside their own dashboard is honoured (a same-site path only, so no open redirects).
 * - A tenant coming from a public listing or search (`/homes…`) continues to the same page inside the dashboard.
 * - Anything else (the other side's dashboard, other public pages, auth pages) goes to their dashboard home.
 */
export function destinationFor(user: { roles: readonly Role[] }, next: unknown): string {
  const portal = portalOf(user);
  const home = PORTAL_HOME[portal];
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return home;
  if (portalOfPath(next) === portal) return next;
  if (portal === 'tenant' && /^\/homes(\/|\?|$)/.test(next)) return `/tenant${next}`;
  return home;
}
