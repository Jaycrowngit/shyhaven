import { describe, expect, it } from 'vitest';
import { destinationFor, portalOf, portalOfPath } from './portal';

const tenant = { roles: ['tenant'] as const };
const landlord = { roles: ['landlord'] as const };
/** Accounts created before the split held both roles. */
const legacyBoth = { roles: ['tenant', 'landlord'] as const };

describe('portalOf', () => {
  it('puts each account in exactly one dashboard', () => {
    expect(portalOf(tenant)).toBe('tenant');
    expect(portalOf(landlord)).toBe('landlord');
    expect(portalOf(legacyBoth)).toBe('landlord');
  });
});

describe('portalOfPath', () => {
  it('knows which dashboard a path is in, and leaves public pages alone', () => {
    expect(portalOfPath('/tenant')).toBe('tenant');
    expect(portalOfPath('/tenant/bookings/b_1')).toBe('tenant');
    expect(portalOfPath('/landlord/listings/new')).toBe('landlord');
    expect(portalOfPath('/landlords')).toBeNull(); // the public "For Landlords" page
    expect(portalOfPath('/tenants-guide')).toBeNull();
    expect(portalOfPath('/homes/x')).toBeNull();
    expect(portalOfPath('/')).toBeNull();
  });
});

describe('destinationFor (after sign-in)', () => {
  it('sends each account to its own dashboard by default', () => {
    expect(destinationFor(tenant, undefined)).toBe('/tenant');
    expect(destinationFor(tenant, '')).toBe('/tenant');
    expect(destinationFor(landlord, null)).toBe('/landlord');
  });

  it('never lets a tenant into the landlord dashboard, or a landlord into the tenant one', () => {
    expect(destinationFor(tenant, '/landlord/listings/new')).toBe('/tenant');
    expect(destinationFor(tenant, '/landlord')).toBe('/tenant');
    expect(destinationFor(landlord, '/tenant/bookings/b_1')).toBe('/landlord');
    expect(destinationFor(legacyBoth, '/tenant')).toBe('/landlord');
  });

  it('returns people to their own dashboard pages', () => {
    expect(destinationFor(tenant, '/tenant/bookings/b_1?payment=done')).toBe('/tenant/bookings/b_1?payment=done');
    expect(destinationFor(landlord, '/landlord/onboarding')).toBe('/landlord/onboarding');
  });

  it('never lands anyone on the marketing site', () => {
    // A tenant who tapped "Rent this home" on a public listing continues to it inside the dashboard.
    expect(destinationFor(tenant, '/homes/flat-in-yaba')).toBe('/tenant/homes/flat-in-yaba');
    expect(destinationFor(tenant, '/homes?city=Lagos')).toBe('/tenant/homes?city=Lagos');
    expect(destinationFor(tenant, '/homes')).toBe('/tenant/homes');
    expect(destinationFor(tenant, '/homesick')).toBe('/tenant');
    expect(destinationFor(landlord, '/homes/flat-in-yaba')).toBe('/landlord');
    expect(destinationFor(tenant, '/')).toBe('/tenant');
    expect(destinationFor(tenant, '/about')).toBe('/tenant');
    expect(destinationFor(landlord, '/landlords')).toBe('/landlord');
  });

  it('ignores off-site and auth-page destinations', () => {
    expect(destinationFor(tenant, 'https://evil.example')).toBe('/tenant');
    expect(destinationFor(tenant, '//evil.example')).toBe('/tenant');
    expect(destinationFor(tenant, '/\\evil.example')).toBe('/tenant');
    expect(destinationFor(landlord, '/sign-in?next=/tenant')).toBe('/landlord');
    expect(destinationFor(tenant, '/sign-up')).toBe('/tenant');
  });
});
