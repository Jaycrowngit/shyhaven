import type { ListingStatus } from '../domain';
import { OWNERSHIP_DOC_KINDS, type OwnListing, type OwnershipDocKind, type StatusChange } from '../types';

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
    coverPhoto: photos[0] ?? { key: '', url: '', alt: '' },
    verifiedAt: l.publishedAt,
    isSample: false,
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
