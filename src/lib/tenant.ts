import type { BookingStatus } from './domain';
import type { Booking, Inspection, MaintenanceRequest } from './types';

/** Bookings still in progress: shown first, with a progress tracker. */
export const ACTIVE_BOOKING: readonly BookingStatus[] = ['pending_payment', 'paid_held', 'disputed'];

/** Statuses where SkyHaven is holding the tenant's money. */
const HELD: readonly BookingStatus[] = ['paid_held', 'disputed'];

/** The one thing the tenant should do next, most urgent first. */
export type NextStep =
  | { kind: 'pay'; booking: Booking }
  | { kind: 'dispute'; booking: Booking }
  | { kind: 'confirm_move_in'; booking: Booking }
  | { kind: 'move_in_soon'; booking: Booking }
  | { kind: 'inspection'; inspection: Inspection }
  | { kind: 'start' };

/** Lagos calendar date (YYYY-MM-DD), to compare with move-in dates. */
export function lagosDate(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(now);
}

export function nextStep(bookings: Booking[], inspections: Inspection[], now: Date): NextStep {
  const today = lagosDate(now);
  const soonest = <T,>(items: T[], key: (t: T) => string) => [...items].sort((a, b) => key(a).localeCompare(key(b)))[0];

  const unpaid = bookings.filter((b) => b.status === 'pending_payment' && (!b.expiresAt || Date.parse(b.expiresAt) > now.getTime()));
  if (unpaid.length) return { kind: 'pay', booking: soonest(unpaid, (b) => b.expiresAt ?? '')! };

  const disputed = bookings.find((b) => b.status === 'disputed');
  if (disputed) return { kind: 'dispute', booking: disputed };

  const held = bookings.filter((b) => b.status === 'paid_held');
  const movedIn = held.filter((b) => b.moveInDate <= today);
  if (movedIn.length) return { kind: 'confirm_move_in', booking: soonest(movedIn, (b) => b.moveInDate)! };
  if (held.length) return { kind: 'move_in_soon', booking: soonest(held, (b) => b.moveInDate)! };

  const upcoming = upcomingInspections(inspections, now);
  if (upcoming.length) return { kind: 'inspection', inspection: upcoming[0]! };

  return { kind: 'start' };
}

/** Requested or confirmed inspections that haven't happened yet, soonest first. */
export function upcomingInspections(inspections: Inspection[], now: Date): Inspection[] {
  return inspections
    .filter((i) => (i.status === 'requested' || i.status === 'confirmed') && Date.parse(i.slotAt) >= now.getTime())
    .sort((a, b) => a.slotAt.localeCompare(b.slotAt));
}

/** What SkyHaven is holding for the tenant right now, until they move in. */
export function moneyHeld(bookings: Booking[]): number {
  return bookings.filter((b) => HELD.includes(b.status)).reduce((sum, b) => sum + b.price.tenantTotal, 0);
}

/**
 * The step in progress on Booked → Paid, held safely → Moved in (3 once all are done). Booking is done as soon as
 * the booking exists, so an unpaid one is on step 1. Null for bookings that ended without a move-in.
 */
export function bookingProgress(status: BookingStatus): 1 | 2 | 3 | null {
  if (status === 'pending_payment') return 1;
  if (status === 'paid_held' || status === 'disputed') return 2;
  if (status === 'released') return 3;
  return null;
}

/** How long before the tenancy ends the dashboard starts reminding the tenant about renewal. */
export const RENEWAL_NOTICE_DAYS = 60;

/**
 * Where the tenant is with the home they've secured:
 * - `moving_in`: rent paid and held by SkyHaven, move-in day still ahead;
 * - `confirm`: move-in day has come, waiting for them to confirm (or report a problem);
 * - `living`: they confirmed, the landlord was paid, and the year's rent is running.
 */
export type HomePhase = 'moving_in' | 'confirm' | 'living';

/** The home a tenant has secured or lives in, and where they are in its year of rent. */
export interface CurrentHome {
  booking: Booking;
  phase: HomePhase;
  /** Last day covered by the rent paid: a year after move-in (Lagos date, YYYY-MM-DD). */
  renewsOn: string;
  /** Days until the rent renews. */
  daysLeft: number;
  /** Days until move-in; 0 on the day or after. */
  daysToMoveIn: number;
  /** Months since move-in, 1 to 12 (0 before move-in). */
  month: number;
  renewalSoon: boolean;
}

const DAY_MS = 86_400_000;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

/** Same calendar day a year later (29 February becomes 28 February). */
function aYearAfter(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y + 1, m - 1, d));
  if (next.getUTCDate() !== d) next.setUTCDate(0);
  return next.toISOString().slice(0, 10);
}

/**
 * The tenant's home, from the moment the rent is paid: the most recently paid booking that is either held by
 * SkyHaven (paid, not yet moved in) or released with its year still running. Null while they are still looking,
 * between homes, or when the only booking is unpaid or under review.
 */
export function currentHome(bookings: Booking[], now: Date): CurrentHome | null {
  const today = lagosDate(now);
  const home = bookings
    .filter((b) => b.status === 'paid_held' || (b.status === 'released' && b.moveInDate <= today && aYearAfter(b.moveInDate) > today))
    .sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt))[0];
  if (!home) return null;
  const renewsOn = aYearAfter(home.moveInDate);
  const daysLeft = dayNumber(renewsOn) - dayNumber(today);
  const daysToMoveIn = Math.max(0, dayNumber(home.moveInDate) - dayNumber(today));
  const phase: HomePhase = home.status === 'released' ? 'living' : daysToMoveIn > 0 ? 'moving_in' : 'confirm';
  const [y0, m0, d0] = home.moveInDate.split('-').map(Number) as [number, number, number];
  const [y1, m1, d1] = today.split('-').map(Number) as [number, number, number];
  const monthsDone = (y1 - y0) * 12 + (m1 - m0) - (d1 < d0 ? 1 : 0);
  return {
    booking: home,
    phase,
    renewsOn,
    daysLeft,
    daysToMoveIn,
    month: phase === 'living' ? Math.min(12, monthsDone + 1) : 0,
    renewalSoon: phase === 'living' && daysLeft <= RENEWAL_NOTICE_DAYS,
  };
}

// ---------- The home calendar ----------

export type CalendarKind = 'rent' | 'move_in' | 'confirm' | 'renewal' | 'inspection' | 'repair';

/** One date on the tenant's home calendar. `date` is the Lagos day; `at` is the exact time when there is one. */
export interface CalendarEvent {
  date: string;
  at?: string;
  kind: CalendarKind;
  title: string;
  detail?: string;
  href?: string;
}

const lagosDay = (iso: string) => lagosDate(new Date(iso));
const daysBefore = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

/**
 * Everything dated about the tenant's home: rent paid, move-in, the last day to report a problem, the renewal
 * reminder and renewal, upcoming inspections and repair visits. Sorted by day, then time.
 */
export function homeCalendar(
  home: CurrentHome,
  inspections: Inspection[],
  maintenance: Pick<MaintenanceRequest, 'id' | 'category' | 'status' | 'visitAt' | 'listing'>[],
  repairLabel: (category: MaintenanceRequest['category']) => string,
): CalendarEvent[] {
  const b = home.booking;
  const booking = `/tenant/bookings/${b.id}`;
  const events: CalendarEvent[] = [];
  if (b.paidAt) events.push({ date: lagosDay(b.paidAt), at: b.paidAt, kind: 'rent', title: 'Rent paid', detail: b.listing.title, href: booking });
  events.push({ date: b.moveInDate, kind: 'move_in', title: home.phase === 'living' ? 'Moved in' : 'Move-in day', detail: b.listing.title, href: booking });
  if (home.phase !== 'living' && b.autoReleaseAt)
    events.push({ date: lagosDay(b.autoReleaseAt), at: b.autoReleaseAt, kind: 'confirm', title: 'Last day to report a problem', detail: 'After this, the rent goes to the landlord', href: booking });
  events.push({ date: daysBefore(home.renewsOn, RENEWAL_NOTICE_DAYS), kind: 'renewal', title: 'Renewal reminder', detail: 'Talk to your landlord about the next year', href: booking });
  events.push({ date: home.renewsOn, kind: 'renewal', title: 'Rent renews', detail: b.listing.title, href: booking });
  for (const i of inspections)
    if (i.status === 'requested' || i.status === 'confirmed')
      events.push({ date: lagosDay(i.slotAt), at: i.slotAt, kind: 'inspection', title: 'Inspection', detail: i.listing.title, href: `/tenant/homes/${i.listing.slug}` });
  for (const m of maintenance)
    if (m.visitAt && (m.status === 'scheduled' || m.status === 'resolved'))
      events.push({ date: lagosDay(m.visitAt), at: m.visitAt, kind: 'repair', title: 'Repair visit', detail: repairLabel(m.category), href: '/tenant/maintenance' });
  return events.sort((x, y) => x.date.localeCompare(y.date) || (x.at ?? '').localeCompare(y.at ?? ''));
}

/** Homes the tenant can ask for repairs on: paid for (held or under review), or moved into with the year still running. */
export function securedHomes(bookings: Booking[], now: Date): Booking[] {
  const today = lagosDate(now);
  return bookings.filter(
    (b) => b.status === 'paid_held' || b.status === 'disputed' || (b.status === 'released' && b.moveInDate <= today && aYearAfter(b.moveInDate) > today),
  );
}
