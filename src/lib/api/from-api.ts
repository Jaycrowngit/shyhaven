import type { BookingStatus, ListingStatus } from '../domain';
import {
  availabilityOf,
  type Booking,
  type Inspection,
  type InspectionStatus,
  type ListingDetail,
  type ListingSummary,
  LISTING_TYPES,
  type ListingType,
  type MaintenanceRequest,
  OWNERSHIP_DOC_KINDS,
  type OwnListing,
  type OwnershipDocKind,
  type SearchResult,
  type StatusChange,
  type VerificationCheck,
} from '../types';

/**
 * Turns the API's listing rows into the shapes the pages use. The API names amounts `…Minor`
 * and keeps photos and documents separately; the pages expect `rent`, `photos` and so on.
 * Kept apart from http.ts (which only runs on the server) so it can be unit tested.
 */

/** A listing as GET /me/listings and GET /me/listings/:id return it (the owner's view). */
export interface ApiOwnListing {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: OwnListing['type'];
  bedrooms: number;
  bathrooms: number;
  rentMinor: number;
  currency: OwnListing['currency'];
  rentPeriod: 'monthly' | 'yearly';
  fees: { serviceCharge?: number; cautionDeposit?: number; legalFee?: number };
  address: string;
  area: string | null;
  city: string;
  status: ListingStatus;
  publishedAt: string | null;
  updatedAt: string;
  /** Only on GET /me/listings/:id. */
  media?: { key: string; kind: 'photo' | 'video'; url: string }[];
  /** The API stores the kind as free text. */
  documents?: { id: string; kind: string; verified: boolean }[];
  history?: StatusChange[];
  reviewNote?: string | null;
  payoutPreview?: OwnListing['payoutPreview'];
}

const DOC_FILE_NAME: Record<OwnershipDocKind, string> = {
  title_deed: 'Title deed',
  certificate_of_occupancy: 'Certificate of Occupancy',
  mandate_letter: 'Mandate letter',
  other: 'Other document',
};

const docKind = (kind: string): OwnershipDocKind =>
  (OWNERSHIP_DOC_KINDS as readonly string[]).includes(kind) ? (kind as OwnershipDocKind) : 'other';

export function toOwnListing(l: ApiOwnListing): OwnListing {
  const photos = (l.media ?? []).filter((m) => m.kind === 'photo').map((m) => ({ key: m.key, url: m.url, alt: l.title }));
  const fees = { serviceCharge: l.fees.serviceCharge ?? 0, cautionDeposit: l.fees.cautionDeposit ?? 0, legalFee: l.fees.legalFee ?? 0 };
  return {
    id: l.id,
    slug: l.slug,
    title: l.title,
    type: l.type,
    bedrooms: l.bedrooms,
    bathrooms: l.bathrooms,
    rent: l.rentMinor,
    // The web app only lists yearly rent, which is also the API's default.
    rentPeriod: 'year',
    currency: l.currency,
    area: l.area ?? '',
    city: l.city,
    coverPhoto: photos[0] ?? { key: '', url: NO_PHOTO, alt: l.title },
    verifiedAt: l.publishedAt,
    isSample: false,
    availability: availabilityOf(l.status),
    description: l.description,
    photos,
    fees,
    // The API doesn't store these yet.
    amenities: [],
    furnished: false,
    availableFrom: '',
    checks: [],
    landlordFirstName: '',
    landlordVerified: false,
    available: l.status === 'published',
    status: l.status,
    address: l.address,
    updatedAt: l.updatedAt,
    history: l.history ?? [],
    reviewNote: l.reviewNote ?? null,
    payoutPreview: l.payoutPreview ?? { commission: 0, landlordPayout: l.rentMinor },
    documents: (l.documents ?? []).map((d) => ({ kind: docKind(d.kind), fileName: DOC_FILE_NAME[docKind(d.kind)] })),
  };
}

// ---------- Tenant: bookings, inspections, saved homes ----------

/** Card details the API adds to bookings, inspections and saved homes (its `cardColumns` plus the first photo). */
export interface ApiCard {
  id: string;
  slug: string;
  title: string;
  /** The API also has `bungalow`, which the web app shows as a house. */
  type: string;
  bedrooms: number;
  bathrooms: number;
  rentMinor: number;
  currency: ListingSummary['currency'];
  rentPeriod: 'monthly' | 'yearly';
  area: string | null;
  city: string;
  publishedAt: string | null;
  coverUrl: string | null;
  /** Sent on saved homes and listing pages; search only ever returns published homes. */
  status?: string;
}

/** Shown when a home has no photo yet. */
export const NO_PHOTO = '/images/no-photo.svg';

const listingType = (type: string): ListingType => ((LISTING_TYPES as readonly string[]).includes(type) ? (type as ListingType) : 'house');

export function toListingSummary(c: ApiCard): ListingSummary {
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    type: listingType(c.type),
    bedrooms: c.bedrooms,
    bathrooms: c.bathrooms,
    rent: c.rentMinor,
    rentPeriod: 'year',
    currency: c.currency,
    area: c.area ?? '',
    city: c.city,
    coverPhoto: { key: c.coverUrl ?? '', url: c.coverUrl ?? NO_PHOTO, alt: c.title },
    verifiedAt: c.publishedAt,
    isSample: false,
    availability: availabilityOf(c.status),
  };
}

// ---------- Public: search and listing pages ----------

/** GET /search/listings. Each item is a card plus an approximate location. */
export interface ApiSearchPage {
  items: ApiCard[];
  total: number;
  nextCursor: string | null;
}

export function toSearchResult(page: ApiSearchPage): SearchResult {
  return { items: page.items.map(toListingSummary), total: page.total, nextCursor: page.nextCursor };
}

/** The checks a reviewer can tick, in the order the listing page shows them. */
export const VERIFICATION_CHECKS: VerificationCheck[] = [
  { key: 'ownership', label: 'Ownership documents match the landlord’s ID' },
  { key: 'photos', label: 'Photos are real and current' },
  { key: 'location', label: 'Location matches the address' },
  { key: 'price', label: 'Price is in line with the area' },
  { key: 'fees', label: 'All fees are shown up front' },
];

/** GET /listings/:slug: the public listing page. No street address or contact details. */
export interface ApiListingDetail extends ApiCard {
  description: string;
  fees: { serviceCharge?: number; cautionDeposit?: number; legalFee?: number };
  status: ListingStatus;
  landlordFirstName: string | null;
  landlordVerified?: boolean;
  media: { key: string; kind: 'photo' | 'video'; url: string }[];
  /** Keys the approving reviewer ticked. */
  checks?: string[];
}

export function toListingDetail(d: ApiListingDetail): ListingDetail {
  const summary = toListingSummary({ ...d, coverUrl: d.media.find((m) => m.kind === 'photo')?.url ?? null });
  const photos = d.media.filter((m) => m.kind === 'photo').map((m, i) => ({ key: m.key, url: m.url, alt: `${d.title}, photo ${i + 1}` }));
  const ticked = new Set(d.checks ?? []);
  return {
    ...summary,
    description: d.description,
    photos: photos.length ? photos : [summary.coverPhoto],
    fees: { serviceCharge: d.fees.serviceCharge ?? 0, cautionDeposit: d.fees.cautionDeposit ?? 0, legalFee: d.fees.legalFee ?? 0 },
    // The API doesn't store amenities, furnishing or a move-in date yet. A published home is available from when it went live.
    amenities: [],
    furnished: false,
    availableFrom: (d.publishedAt ?? new Date(0).toISOString()).slice(0, 10),
    checks: VERIFICATION_CHECKS.filter((c) => ticked.has(c.key)),
    landlordFirstName: d.landlordFirstName ?? 'The landlord',
    landlordVerified: d.landlordVerified ?? false,
    available: d.status === 'published',
  };
}

/** GET /bookings and GET /bookings/:id, as the tenant. The detail adds the address, landlord and dispute once paid. */
export interface ApiBooking {
  id: string;
  status: BookingStatus;
  moveInDate: string;
  currency: Booking['currency'];
  expiresAt: string | null;
  paidAt: string | null;
  releasedAt: string | null;
  autoReleaseAt?: string | null;
  createdAt: string;
  price: { rent: number; serviceFee: number; cautionDeposit: number; total: number };
  listing: ApiCard & { address?: string | null };
  landlord?: { name: string | null; phone: string | null } | null;
  dispute?: { reason: string; openedAt: string; status: 'open' | 'proposed' | 'resolved' } | null;
}

export function toBooking(b: ApiBooking): Booking {
  return {
    id: b.id,
    listing: toListingSummary(b.listing),
    status: b.status,
    moveInDate: b.moveInDate,
    price: { rent: b.price.rent, tenantFee: b.price.serviceFee, cautionDeposit: b.price.cautionDeposit, tenantTotal: b.price.total },
    currency: b.currency,
    createdAt: b.createdAt,
    expiresAt: b.expiresAt,
    paidAt: b.paidAt,
    releasedAt: b.releasedAt,
    autoReleaseAt: b.autoReleaseAt ?? null,
    address: b.listing.address ?? null,
    landlordContact: b.landlord ? { name: b.landlord.name ?? 'Your landlord', phone: b.landlord.phone ?? '' } : null,
    dispute: b.dispute
      ? { reason: b.dispute.reason, openedAt: b.dispute.openedAt, status: b.dispute.status === 'resolved' ? 'resolved' : 'open' }
      : null,
  };
}

/** GET /me/inspections. */
export interface ApiInspection {
  id: string;
  slotAt: string;
  status: InspectionStatus;
  listing: ApiCard & { address: string | null };
}

/** GET /me/maintenance and POST /bookings/:id/maintenance. Dates come as ISO strings. */
export interface ApiMaintenance {
  id: string;
  bookingId: string;
  listing?: { id: string; slug: string; title: string; area: string | null; city: string | null };
  category: MaintenanceRequest['category'];
  urgency: MaintenanceRequest['urgency'];
  details: string;
  status: MaintenanceRequest['status'];
  visitAt: string | null;
  note: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export function toMaintenanceRequest(m: ApiMaintenance): MaintenanceRequest {
  return {
    id: m.id,
    bookingId: m.bookingId,
    listing: { id: m.listing?.id ?? '', slug: m.listing?.slug ?? '', title: m.listing?.title ?? 'Your home', area: m.listing?.area ?? '', city: m.listing?.city ?? '' },
    category: m.category,
    urgency: m.urgency,
    details: m.details,
    status: m.status,
    visitAt: m.visitAt,
    note: m.note,
    createdAt: m.createdAt,
    resolvedAt: m.resolvedAt,
  };
}

export function toInspection(i: ApiInspection): Inspection {
  return { id: i.id, slotAt: i.slotAt, status: i.status, listing: toListingSummary(i.listing) };
}
