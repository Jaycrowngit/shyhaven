import type { BookingStatus, ListingStatus, MinorUnits } from './domain';
import type { Currency, InspectionStatus, ListingType, MaintenanceCategory, MaintenanceStatus, MaintenanceUrgency } from './types';

const moneyFormatters = new Map<string, Intl.NumberFormat>();

/** Formats minor units for display only. Never do money maths on the result. */
export function formatMoney(amount: MinorUnits, currency: Currency = 'NGN', opts: { kobo?: boolean } = {}): string {
  const key = `${currency}:${opts.kobo ? 2 : 0}`;
  let f = moneyFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      minimumFractionDigits: opts.kobo ? 2 : 0,
      maximumFractionDigits: opts.kobo ? 2 : 0,
    });
    moneyFormatters.set(key, f);
  }
  return f.format(amount / 100);
}

/** Converts a whole-naira amount typed by a user into kobo, rejecting anything that isn't a safe integer. */
export function nairaToMinor(naira: number): MinorUnits {
  const minor = Math.round(naira * 100);
  if (!Number.isSafeInteger(minor) || minor < 0) throw new RangeError('Amount out of range');
  return minor;
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Africa/Lagos',
});

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));

const longDayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });
const hourFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Lagos' });
const chipWeekdayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Africa/Lagos' });
const chipDayFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone: 'Africa/Lagos' });
const chipTimeFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' });

/** "Thursday, 4 December" in Lagos time, for dashboard headers. */
export const formatLongDay = (now: Date) => longDayFmt.format(now);
const monthYearFmt = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
/** "December 2026", for "Member since". */
export const formatMonthYear = (iso: string) => monthYearFmt.format(new Date(iso));

/** "Good morning" / "Good afternoon" / "Good evening", by the hour in Lagos. */
export function greeting(now: Date): string {
  const h = Number(hourFmt.format(now));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** How long until `iso`, in words: "2 days, 4 hours", "3 hours", "less than an hour". */
export function timeUntil(iso: string, now: Date): string {
  const ms = Date.parse(iso) - now.getTime();
  if (ms <= 0) return 'now';
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (days > 0) return rest ? `${plural(days, 'day')}, ${plural(rest, 'hour')}` : plural(days, 'day');
  if (hours > 0) return plural(hours, 'hour');
  return 'less than an hour';
}

/** Parts for a calendar-style date chip: { weekday: 'FRI', day: '5', time: '10:00 am' }, in Lagos time. */
export function dateChip(iso: string) {
  const d = new Date(iso);
  return { weekday: chipWeekdayFmt.format(d).toUpperCase(), day: chipDayFmt.format(d), time: chipTimeFmt.format(d) };
}

export const LISTING_TYPE_LABEL: Record<ListingType, string> = {
  apartment: 'Flat',
  house: 'House',
  duplex: 'Duplex',
  studio: 'Self-contain',
  room: 'Room',
};

export function bedsLabel(bedrooms: number, type: ListingType): string {
  if (type === 'studio') return 'Self-contain';
  return `${bedrooms} bed${bedrooms === 1 ? '' : 's'}`;
}

type Tone = 'neutral' | 'info' | 'verified' | 'warning' | 'danger';

export const LISTING_STATUS_UI: Record<ListingStatus, { label: string; tone: Tone; hint: string }> = {
  draft: { label: 'Draft', tone: 'neutral', hint: 'Only you can see this. Submit it when it is ready.' },
  submitted: { label: 'Waiting for review', tone: 'info', hint: 'Our team reviews new listings within 24 hours.' },
  in_review: { label: 'In review', tone: 'info', hint: 'A reviewer is checking your listing now.' },
  changes_requested: { label: 'Changes needed', tone: 'warning', hint: 'Fix the points below and resubmit.' },
  rejected: { label: 'Not approved', tone: 'danger', hint: 'This listing cannot be published.' },
  published: { label: 'Live', tone: 'verified', hint: 'Verified and visible to tenants.' },
  paused: { label: 'Paused', tone: 'neutral', hint: 'Hidden from search until you resume it.' },
  reserved: { label: 'Reserved', tone: 'info', hint: 'A tenant has paid. Rent is held until they move in.' },
  rented: { label: 'Rented', tone: 'verified', hint: 'The tenant moved in and rent was released.' },
  archived: { label: 'Archived', tone: 'neutral', hint: 'No longer active.' },
};

export const BOOKING_STATUS_UI: Record<BookingStatus, { label: string; tone: Tone }> = {
  pending_payment: { label: 'Awaiting payment', tone: 'warning' },
  paid_held: { label: 'Paid · held safely', tone: 'verified' },
  disputed: { label: 'Under review', tone: 'danger' },
  released: { label: 'Moved in', tone: 'verified' },
  refunded: { label: 'Refunded', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const INSPECTION_STATUS_UI: Record<InspectionStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Requested', tone: 'info' },
  confirmed: { label: 'Confirmed', tone: 'verified' },
  done: { label: 'Done', tone: 'neutral' },
  no_show: { label: 'Missed', tone: 'warning' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const MAINTENANCE_STATUS_UI: Record<MaintenanceStatus, { label: string; tone: Tone }> = {
  received: { label: 'Received', tone: 'info' },
  scheduled: { label: 'Visit booked', tone: 'verified' },
  resolved: { label: 'Fixed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const MAINTENANCE_CATEGORY_LABEL: Record<MaintenanceCategory, string> = {
  plumbing: 'Plumbing and water',
  electrical: 'Electrical and power',
  appliance: 'Appliances',
  structure: 'Doors, windows and walls',
  pest: 'Pests',
  security: 'Locks and security',
  other: 'Something else',
};

export const MAINTENANCE_URGENCY_UI: Record<MaintenanceUrgency, { label: string; hint: string; tone: Tone }> = {
  emergency: { label: 'Emergency', hint: 'Unsafe, or no water, power or lock', tone: 'danger' },
  soon: { label: 'Soon', hint: 'Within a few days', tone: 'warning' },
  routine: { label: 'Routine', hint: 'When it suits', tone: 'neutral' },
};

export type { Tone };

/** +2348031234567 → 0803 123 4567, the way Nigerians write it. Anything else is shown as stored. */
export function formatPhoneForDisplay(phone: string): string {
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : phone;
}
