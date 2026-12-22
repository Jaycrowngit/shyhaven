import 'server-only';
import { cookies } from 'next/headers';
import { cookieOptions } from '../session';
import { lagosDate } from '../tenant';
import type { Booking, Inspection, ListingSummary, MaintenanceCategory, MaintenanceRequest, MaintenanceUrgency } from '../types';
import { ApiError } from './errors';
import { mockApi, sampleHome } from './mock';

/**
 * The tenant demo for the sample homes, while `SKYHAVEN_LISTINGS_SOURCE=sample`.
 *
 * Sample homes aren't in the API's database, so the API can't save, inspect or book them. Instead each tenant gets
 * a few starter saved homes and inspections, and can save, book inspections, rent sample homes and request repairs
 * themselves. It all lives in one httpOnly cookie, so it survives restarts and works on serverless hosting, and it
 * is tied to the signed-in account. Paying for a sample booking is pretend: no money moves.
 *
 * Reads work anywhere; changes only from server actions, which are the only places that can set cookies.
 */

const COOKIE = 'sh_demo';
const MAX_AGE = 90 * 24 * 3600;
const DAY = 86_400_000;
const HOUR = 3_600_000;
const PAYMENT_WINDOW_MS = 30 * 60_000;
const AUTO_RELEASE_HOURS = 72;
export const SAMPLE_BOOKING_PREFIX = 'demo_';

type ActiveStatus = 'pending_payment' | 'paid_held' | 'disputed' | 'released';

interface State {
  /** The account this belongs to. Another account in the same browser starts fresh. */
  u: string;
  saved: string[];
  inspections: { id: string; listingId: string; slotAt: string; status: Inspection['status'] }[];
  bookings: {
    id: string;
    listingId: string;
    moveInDate: string;
    status: ActiveStatus;
    createdAt: number;
    paidAt: number | null;
    releasedAt: number | null;
    dispute: { reason: string; openedAt: number } | null;
  }[];
  /** Added later: older cookies don't have it. */
  maintenance?: { id: string; bookingId: string; category: MaintenanceCategory; urgency: MaintenanceUrgency; details: string; createdAt: number; cancelled: boolean }[];
}

const newId = (prefix: string) => `${prefix}${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;
const lagosMidnight = (date: string) => Date.parse(`${date}T00:00:00+01:00`);
const addDays = (date: string, days: number) => lagosDate(new Date(lagosMidnight(date) + days * DAY + HOUR));
/** A viewing time `days` from today at `hour` o'clock Lagos time. */
const slotIn = (now: number, days: number, hour: number) => new Date(lagosMidnight(addDays(lagosDate(new Date(now)), days)) + hour * HOUR).toISOString();

/** The account id from the access token. Only used to keep accounts apart; the API verifies the token itself. */
function accountOf(token: string): string {
  try {
    const sub = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()).sub;
    return typeof sub === 'string' && sub ? sub : 'anon';
  } catch {
    return 'anon';
  }
}

/**
 * What a new tenant starts with: saved homes and inspections, but no rental, so they begin on the house-hunting
 * dashboard and switch to the home dashboard once they rent (and pretend-pay for) a sample home.
 */
function starter(u: string, now: number): State {
  return {
    u,
    saved: ['l_yaba', 'l_bodija', 'l_kubwa'],
    inspections: [
      { id: 'demo_insp_1', listingId: 'l_gbagada', slotAt: slotIn(now, 2, 12), status: 'confirmed' },
      { id: 'demo_insp_2', listingId: 'l_ajah', slotAt: slotIn(now, 4, 10), status: 'requested' },
      { id: 'demo_insp_3', listingId: 'l_surulere', slotAt: slotIn(now, -6, 15), status: 'done' },
    ],
    bookings: [],
    maintenance: [],
  };
}

async function load(token: string): Promise<State> {
  const u = accountOf(token);
  const raw = (await cookies()).get(COOKIE)?.value;
  if (raw) {
    try {
      const state = JSON.parse(Buffer.from(raw, 'base64url').toString()) as State;
      if (state.u === u && Array.isArray(state.saved) && Array.isArray(state.inspections) && Array.isArray(state.bookings)) return state;
    } catch {
      // A damaged cookie just starts the demo again.
    }
  }
  return starter(u, Date.now());
}

/** Keeps the cookie well under the 4 KB limit. */
async function store(state: State) {
  state.saved = state.saved.slice(-20);
  state.inspections = state.inspections.slice(-10);
  state.bookings = state.bookings.slice(-6);
  state.maintenance = (state.maintenance ?? []).slice(-5);
  (await cookies()).set(COOKIE, Buffer.from(JSON.stringify(state)).toString('base64url'), { ...cookieOptions, maxAge: MAX_AGE });
}

function home(listingId: string) {
  const h = sampleHome(listingId);
  if (!h) throw new ApiError('not_found', 'Listing not found.', 404);
  return h;
}

function toInspection(i: State['inspections'][number], now: number): Inspection | null {
  const h = sampleHome(i.listingId);
  if (!h) return null;
  // Nobody is there to mark a sample viewing as done, so it is done once its time has passed.
  const past = Date.parse(i.slotAt) < now && (i.status === 'requested' || i.status === 'confirmed');
  return { id: i.id, listing: h.summary, slotAt: i.slotAt, status: past ? 'done' : i.status };
}

function toBooking(b: State['bookings'][number], now: number): Booking | null {
  const h = sampleHome(b.listingId);
  if (!h) return null;
  const expiresAt = b.createdAt + PAYMENT_WINDOW_MS;
  const status = b.status === 'pending_payment' && expiresAt < now ? 'expired' : b.status;
  const paid = b.paidAt !== null;
  const { rent, tenantFee, cautionDeposit, tenantTotal } = h.price;
  return {
    id: b.id,
    listing: h.summary,
    status,
    moveInDate: b.moveInDate,
    price: { rent, tenantFee, cautionDeposit, tenantTotal },
    currency: 'NGN',
    createdAt: new Date(b.createdAt).toISOString(),
    expiresAt: status === 'pending_payment' ? new Date(expiresAt).toISOString() : null,
    paidAt: paid ? new Date(b.paidAt!).toISOString() : null,
    releasedAt: b.releasedAt ? new Date(b.releasedAt).toISOString() : null,
    autoReleaseAt: status === 'paid_held' ? new Date(lagosMidnight(b.moveInDate) + AUTO_RELEASE_HOURS * HOUR).toISOString() : null,
    address: paid ? h.address : null,
    landlordContact: paid ? { name: h.landlordName, phone: '+234 800 000 0000' } : null,
    dispute: b.dispute ? { reason: b.dispute.reason, openedAt: new Date(b.dispute.openedAt).toISOString(), status: 'open' } : null,
  };
}

/** Demo requests move along on their own: a visit is booked two minutes in, and it's fixed once the visit time has passed. */
const DEMO_SCHEDULE_AFTER_MS = 2 * 60_000;

function toMaintenance(state: State, m: NonNullable<State['maintenance']>[number], now: number): MaintenanceRequest | null {
  const b = state.bookings.find((x) => x.id === m.bookingId);
  const h = b ? sampleHome(b.listingId) : null;
  if (!b || !h) return null;
  const booked = !m.cancelled && now - m.createdAt >= DEMO_SCHEDULE_AFTER_MS;
  // The day after the request, 10 am Lagos time (sooner for an emergency: 3 hours after it was sent).
  const visitAt = m.urgency === 'emergency' ? m.createdAt + 3 * HOUR : lagosMidnight(addDays(lagosDate(new Date(m.createdAt)), 1)) + 10 * HOUR;
  const fixed = booked && now > visitAt + 2 * HOUR;
  return {
    id: m.id,
    bookingId: m.bookingId,
    listing: { id: h.summary.id, slug: h.summary.slug, title: h.summary.title, area: h.summary.area, city: h.summary.city },
    category: m.category,
    urgency: m.urgency,
    details: m.details,
    status: m.cancelled ? 'cancelled' : fixed ? 'resolved' : booked ? 'scheduled' : 'received',
    visitAt: booked ? new Date(visitAt).toISOString() : null,
    note: booked ? 'Demo: a technician from the SkyHaven team will come. No one will actually visit.' : null,
    createdAt: new Date(m.createdAt).toISOString(),
    resolvedAt: fixed ? new Date(visitAt + 2 * HOUR).toISOString() : null,
  };
}

function ownBooking(state: State, bookingId: string) {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b) throw new ApiError('not_found', 'Booking not found.', 404);
  return b;
}

export const isSampleListing = (listingId: string) => sampleHome(listingId) !== null;
export const isSampleBooking = (bookingId: string) => bookingId.startsWith(SAMPLE_BOOKING_PREFIX);

export const sampleActivity = {
  async savedListings(token: string): Promise<ListingSummary[]> {
    const state = await load(token);
    return state.saved.flatMap((id) => sampleHome(id)?.summary ?? []).reverse();
  },

  async setSaved(token: string, listingId: string, saved: boolean) {
    home(listingId);
    const state = await load(token);
    state.saved = state.saved.filter((id) => id !== listingId);
    if (saved) state.saved.push(listingId);
    await store(state);
  },

  async myInspections(token: string): Promise<Inspection[]> {
    const now = Date.now();
    return (await load(token)).inspections.flatMap((i) => toInspection(i, now) ?? []);
  },

  async requestInspection(token: string, { listingId, slotAt }: { listingId: string; slotAt: string }): Promise<Inspection> {
    const h = home(listingId);
    if (!h.available) throw new ApiError('conflict', 'This home is no longer available for inspection.', 409);
    const state = await load(token);
    const now = Date.now();
    const active = state.inspections.some((i) => i.listingId === listingId && ['requested', 'confirmed'].includes(toInspection(i, now)?.status ?? ''));
    if (active) throw new ApiError('conflict', 'You already have an inspection booked for this home.', 409);
    if (!(await mockApi.inspectionSlots(listingId)).includes(slotAt)) throw new ApiError('conflict', 'That time was just taken. Pick another slot.', 409);
    const row = { id: newId(`${SAMPLE_BOOKING_PREFIX}insp_`), listingId, slotAt, status: 'requested' as const };
    state.inspections.push(row);
    await store(state);
    return toInspection(row, now)!;
  },

  async myBookings(token: string): Promise<Booking[]> {
    const now = Date.now();
    return (await load(token)).bookings.flatMap((b) => toBooking(b, now) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getBooking(token: string, bookingId: string): Promise<Booking> {
    const b = toBooking(ownBooking(await load(token), bookingId), Date.now());
    if (!b) throw new ApiError('not_found', 'Booking not found.', 404);
    return b;
  },

  async createBooking(token: string, { listingId, moveInDate }: { listingId: string; moveInDate: string }): Promise<Booking> {
    const h = home(listingId);
    if (!h.available) throw new ApiError('conflict', 'Someone else has just reserved this home.', 409);
    const today = lagosDate(new Date());
    const earliest = h.availableFrom > today ? h.availableFrom : addDays(today, 1);
    if (moveInDate < earliest) throw new ApiError('validation', 'Pick a move-in date on or after the date the home is available.', 400, { moveInDate: 'Too early' });
    if (moveInDate > addDays(today, 180)) throw new ApiError('validation', 'Move-in must be within the next 6 months.', 400, { moveInDate: 'Too far ahead' });

    const state = await load(token);
    const now = Date.now();
    const current = state.bookings.find((b) => b.listingId === listingId && ['pending_payment', 'paid_held', 'disputed'].includes(toBooking(b, now)?.status ?? ''));
    if (current?.status === 'pending_payment') {
      current.moveInDate = moveInDate;
    } else if (current) {
      throw new ApiError('conflict', 'You’ve already paid for this home. See it under My rent.', 409);
    }
    const row = current ?? {
      id: newId(`${SAMPLE_BOOKING_PREFIX}bk_`),
      listingId,
      moveInDate,
      status: 'pending_payment' as const,
      createdAt: now,
      paidAt: null,
      releasedAt: null,
      dispute: null,
    };
    if (!current) state.bookings.push(row);
    await store(state);
    return toBooking(row, now)!;
  },

  /** Pretend checkout: marks the booking paid at once and goes straight back to it. */
  async initPayment(token: string, bookingId: string): Promise<{ checkoutUrl: string; reference: string }> {
    const state = await load(token);
    const b = ownBooking(state, bookingId);
    const status = toBooking(b, Date.now())?.status;
    if (status === 'expired') throw new ApiError('conflict', 'This booking expired. Start again from the listing.', 409);
    if (status !== 'pending_payment') throw new ApiError('conflict', 'This booking is already paid.', 409);
    b.status = 'paid_held';
    b.paidAt = Date.now();
    await store(state);
    return { checkoutUrl: `/tenant/bookings/${b.id}?payment=done`, reference: `SAMPLE-${b.id.slice(-8).toUpperCase()}` };
  },

  async confirmMoveIn(token: string, bookingId: string): Promise<Booking> {
    const state = await load(token);
    const b = ownBooking(state, bookingId);
    if (b.status !== 'paid_held') throw new ApiError('conflict', 'This booking can’t be confirmed now.', 409);
    b.status = 'released';
    b.releasedAt = Date.now();
    await store(state);
    return toBooking(b, Date.now())!;
  },

  async myMaintenance(token: string): Promise<MaintenanceRequest[]> {
    const state = await load(token);
    const now = Date.now();
    return (state.maintenance ?? []).flatMap((m) => toMaintenance(state, m, now) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async requestMaintenance(
    token: string,
    bookingId: string,
    input: { category: MaintenanceCategory; urgency: MaintenanceUrgency; details: string },
  ): Promise<MaintenanceRequest> {
    const state = await load(token);
    const b = ownBooking(state, bookingId);
    const status = toBooking(b, Date.now())?.status;
    if (status !== 'paid_held' && status !== 'disputed' && status !== 'released')
      throw new ApiError('conflict', 'Maintenance opens once the rent for this home is paid.', 409);
    const now = Date.now();
    const open = (state.maintenance ?? []).filter((m) => ['received', 'scheduled'].includes(toMaintenance(state, m, now)?.status ?? ''));
    if (open.length >= 3) throw new ApiError('conflict', 'You have 3 open demo requests. Cancel one to try another.', 409);
    // Kept short: the whole demo lives in one cookie.
    const row = { id: newId(`${SAMPLE_BOOKING_PREFIX}mr_`), bookingId, category: input.category, urgency: input.urgency, details: input.details.slice(0, 140), createdAt: now, cancelled: false };
    state.maintenance = [...(state.maintenance ?? []), row];
    await store(state);
    return toMaintenance(state, row, now)!;
  },

  async cancelMaintenance(token: string, requestId: string): Promise<void> {
    const state = await load(token);
    const m = (state.maintenance ?? []).find((x) => x.id === requestId);
    if (!m) throw new ApiError('not_found', 'Request not found.', 404);
    const status = toMaintenance(state, m, Date.now())?.status;
    if (status !== 'received' && status !== 'scheduled') throw new ApiError('conflict', 'This request is already closed.', 409);
    m.cancelled = true;
    await store(state);
  },

  async openDispute(token: string, bookingId: string, { reason }: { reason: string }): Promise<Booking> {
    const state = await load(token);
    const b = ownBooking(state, bookingId);
    if (b.status !== 'paid_held') throw new ApiError('conflict', 'You can report a problem only while rent is held.', 409);
    b.status = 'disputed';
    b.dispute = { reason: reason.slice(0, 300), openedAt: Date.now() };
    await store(state);
    return toBooking(b, Date.now())!;
  },
};
