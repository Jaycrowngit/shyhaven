import { describe, expect, it } from 'vitest';
import { bookingProgress, currentHome, homeCalendar, moneyHeld, nextStep, upcomingInspections } from './tenant';
import type { Booking, Inspection, ListingSummary } from './types';

const listing = { id: 'l1', slug: 'home', title: 'Home' } as ListingSummary;
const now = new Date('2026-12-04T09:00:00Z'); // 10:00 in Lagos

function booking(over: Partial<Booking>): Booking {
  return {
    id: 'b',
    listing,
    status: 'paid_held',
    moveInDate: '2026-12-20',
    price: { rent: 300_000_00, tenantFee: 0, cautionDeposit: 20_000_00, tenantTotal: 320_000_00 },
    currency: 'NGN',
    createdAt: '2026-12-01T00:00:00Z',
    expiresAt: null,
    paidAt: '2026-12-01T00:00:00Z',
    releasedAt: null,
    autoReleaseAt: null,
    address: null,
    landlordContact: null,
    dispute: null,
    ...over,
  };
}

const inspection = (over: Partial<Inspection>): Inspection => ({ id: 'i', listing, slotAt: '2026-12-06T10:00:00Z', status: 'confirmed', ...over });

describe('nextStep', () => {
  it('asks to finish paying first, while the payment window is still open', () => {
    const pay = booking({ id: 'p', status: 'pending_payment', expiresAt: '2026-12-04T09:20:00Z', paidAt: null });
    expect(nextStep([booking({}), pay], [], now)).toEqual({ kind: 'pay', booking: pay });
  });

  it('skips an unpaid booking whose window has closed', () => {
    const lapsed = booking({ status: 'pending_payment', expiresAt: '2026-12-04T08:00:00Z' });
    expect(nextStep([lapsed], [], now).kind).toBe('start');
  });

  it('then an open dispute, then confirming move-in once the date has come (Lagos time)', () => {
    expect(nextStep([booking({ status: 'disputed' })], [], now).kind).toBe('dispute');
    expect(nextStep([booking({ moveInDate: '2026-12-04' })], [], now).kind).toBe('confirm_move_in');
    expect(nextStep([booking({ moveInDate: '2026-12-05' })], [], now).kind).toBe('move_in_soon');
  });

  it('then the next inspection, else how to get started', () => {
    const soon = inspection({ id: 'soon', slotAt: '2026-12-05T10:00:00Z', status: 'requested' });
    const later = inspection({ id: 'later', slotAt: '2026-12-09T10:00:00Z' });
    expect(nextStep([booking({ status: 'released' })], [later, soon], now)).toEqual({ kind: 'inspection', inspection: soon });
    expect(nextStep([], [inspection({ slotAt: '2026-12-01T10:00:00Z' })], now).kind).toBe('start');
  });
});

describe('dashboard figures', () => {
  it('counts money held only while SkyHaven holds it', () => {
    const held = [booking({}), booking({ status: 'disputed' }), booking({ status: 'released' }), booking({ status: 'pending_payment' })];
    expect(moneyHeld(held)).toBe(640_000_00);
  });

  it('lists upcoming inspections soonest first, leaving out past and cancelled ones', () => {
    const list = [
      inspection({ id: 'b', slotAt: '2026-12-09T10:00:00Z' }),
      inspection({ id: 'a', slotAt: '2026-12-05T10:00:00Z' }),
      inspection({ id: 'past', slotAt: '2026-12-01T10:00:00Z' }),
      inspection({ id: 'x', status: 'cancelled' }),
    ];
    expect(upcomingInspections(list, now).map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('places each booking on the progress tracker', () => {
    expect([bookingProgress('pending_payment'), bookingProgress('disputed'), bookingProgress('released'), bookingProgress('expired')]).toEqual([1, 2, 3, null]);
  });
});

describe('currentHome', () => {
  const movedIn = (moveInDate: string) => booking({ id: moveInDate, status: 'released', moveInDate, releasedAt: '2026-01-01T00:00:00Z' });

  it('is the home the tenant moved into, until a year after move-in', () => {
    const home = currentHome([booking({ status: 'refunded' }), movedIn('2026-10-01')], now)!;
    expect(home.booking.id).toBe('2026-10-01');
    expect(home).toMatchObject({ phase: 'living', renewsOn: '2027-10-01', daysLeft: 301, month: 3, renewalSoon: false });
  });

  it('reminds about renewal in the last 60 days, and ends when the year is up', () => {
    expect(currentHome([movedIn('2026-01-20')], now)).toMatchObject({ renewsOn: '2027-01-20', daysLeft: 47, month: 11, renewalSoon: true });
    expect(currentHome([movedIn('2025-12-04')], now)).toBeNull();
    expect(currentHome([movedIn('2025-12-05')], now)?.daysLeft).toBe(1);
  });

  it('starts as soon as the rent is paid: moving in, then confirm on the day, then living there', () => {
    expect(currentHome([booking({ moveInDate: '2026-12-09' })], now)).toMatchObject({ phase: 'moving_in', daysToMoveIn: 5, month: 0, renewsOn: '2027-12-09' });
    expect(currentHome([booking({ moveInDate: '2026-12-04' })], now)).toMatchObject({ phase: 'confirm', daysToMoveIn: 0 });
    expect(currentHome([movedIn('2026-12-01')], now)).toMatchObject({ phase: 'living', month: 1 });
  });

  it('ignores unpaid, refunded and disputed bookings, and shows the home paid for last', () => {
    const unpaid = booking({ status: 'pending_payment', paidAt: null, expiresAt: '2026-12-04T09:20:00Z' });
    expect(currentHome([unpaid, booking({ status: 'refunded' }), booking({ status: 'disputed' })], now)).toBeNull();
    const older = booking({ id: 'older', paidAt: '2026-11-01T00:00:00Z' });
    const newer = booking({ id: 'newer', paidAt: '2026-12-03T00:00:00Z', moveInDate: '2027-01-10' });
    expect(currentHome([older, newer, movedIn('2026-03-01')], now)?.booking.id).toBe('newer');
  });
});

describe('homeCalendar', () => {
  const label = (c: string) => `Label ${c}`;

  it('dates the rent, move-in, the last day to report a problem, the renewal and visits', () => {
    const paid = booking({ id: 'b1', moveInDate: '2026-12-10', paidAt: '2026-12-02T10:00:00Z', autoReleaseAt: '2026-12-13T23:00:00Z' });
    const home = currentHome([paid], now)!;
    const events = homeCalendar(
      home,
      [inspection({ id: 'i', slotAt: '2026-12-06T10:00:00Z', status: 'confirmed' }), inspection({ id: 'x', status: 'cancelled' })],
      [
        { id: 'm1', category: 'plumbing', status: 'scheduled', visitAt: '2026-12-07T09:00:00Z', listing: { id: 'l1', slug: 'home', title: 'Home', area: '', city: '' } },
        { id: 'm2', category: 'pest', status: 'received', visitAt: null, listing: { id: 'l1', slug: 'home', title: 'Home', area: '', city: '' } },
      ],
      label,
    );
    expect(events.map((e) => [e.date, e.kind, e.title])).toEqual([
      ['2026-12-02', 'rent', 'Rent paid'],
      ['2026-12-06', 'inspection', 'Inspection'],
      ['2026-12-07', 'repair', 'Repair visit'],
      ['2026-12-10', 'move_in', 'Move-in day'],
      ['2026-12-14', 'confirm', 'Last day to report a problem'],
      ['2027-10-11', 'renewal', 'Renewal reminder'],
      ['2027-12-10', 'renewal', 'Rent renews'],
    ]);
    expect(events.find((e) => e.kind === 'repair')?.detail).toBe('Label plumbing');
  });

  it('says "Moved in" once the tenant lives there, without the report deadline', () => {
    const home = currentHome([booking({ status: 'released', moveInDate: '2026-11-01', releasedAt: '2026-11-02T00:00:00Z' })], now)!;
    const kinds = homeCalendar(home, [], [], label).map((e) => e.title);
    expect(kinds).toContain('Moved in');
    expect(kinds).not.toContain('Last day to report a problem');
  });
});
