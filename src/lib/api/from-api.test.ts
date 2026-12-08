import { describe, expect, it } from 'vitest';
import { NO_PHOTO, toListingDetail, toOwnListing, toSearchResult, type ApiListingDetail, type ApiOwnListing } from './from-api';

const row: ApiOwnListing = {
  id: 'l1',
  slug: 'bright-2-bed-abc123',
  title: 'Bright 2-bed flat',
  description: 'Serviced.',
  type: 'apartment',
  bedrooms: 2,
  bathrooms: 2,
  rentMinor: 350_000_000,
  currency: 'NGN',
  rentPeriod: 'yearly',
  fees: { cautionDeposit: 20_000_000 },
  address: '12 Adeola Odeku St',
  area: null,
  city: 'Lagos',
  status: 'draft',
  publishedAt: null,
  updatedAt: '2026-12-03T10:00:00.000Z',
};

describe('toOwnListing', () => {
  it('maps a list row: amounts, missing fees and area, no photos yet', () => {
    const l = toOwnListing(row);
    expect(l).toMatchObject({ rent: 350_000_000, area: '', photos: [], documents: [], history: [], reviewNote: null, isSample: false });
    expect(l.fees).toEqual({ serviceCharge: 0, cautionDeposit: 20_000_000, legalFee: 0 });
  });

  it('maps the detail extras: photos only (not videos), document kinds, history and payout preview', () => {
    const l = toOwnListing({
      ...row,
      status: 'changes_requested',
      media: [
        { key: 'a.jpg', kind: 'photo', url: 'https://cdn/a.jpg' },
        { key: 'b.mp4', kind: 'video', url: 'https://cdn/b.mp4' },
      ],
      documents: [
        { id: 'd1', kind: 'certificate_of_occupancy', verified: false },
        { id: 'd2', kind: 'something_new', verified: false },
      ],
      history: [{ from: 'draft', to: 'submitted', at: '2026-12-01T00:00:00.000Z', reason: null }],
      reviewNote: 'Add a photo of the kitchen.',
      payoutPreview: { commission: 35_000_000, landlordPayout: 315_000_000 },
    });
    expect(l.photos).toEqual([{ key: 'a.jpg', url: 'https://cdn/a.jpg', alt: 'Bright 2-bed flat' }]);
    expect(l.coverPhoto.url).toBe('https://cdn/a.jpg');
    expect(l.documents.map((d) => d.kind)).toEqual(['certificate_of_occupancy', 'other']);
    expect(l.history).toHaveLength(1);
    expect(l.reviewNote).toBe('Add a photo of the kitchen.');
    expect(l.payoutPreview.landlordPayout).toBe(315_000_000);
  });
});

const apiDetail: ApiListingDetail = {
  id: '6b7c7f0e-0c4b-4c1e-9d55-0d6c1f3a9b11',
  slug: 'bright-2-bed-lekki-a1b2',
  title: 'Bright 2-bed in Lekki',
  description: 'Quiet street, steady water.',
  type: 'bungalow',
  bedrooms: 2,
  bathrooms: 2,
  rentMinor: 350_000_000,
  currency: 'NGN',
  rentPeriod: 'yearly',
  fees: { cautionDeposit: 50_000_000 },
  area: 'Lekki Phase 1',
  city: 'Lagos',
  status: 'published',
  landlordFirstName: 'Tunde',
  landlordVerified: true,
  publishedAt: '2026-12-01T10:00:00.000Z',
  coverUrl: null,
  media: [
    { key: 'listings/a/1.jpg', kind: 'photo', url: 'https://cdn.example/listings/a/1.jpg' },
    { key: 'listings/a/2.mp4', kind: 'video', url: 'https://cdn.example/listings/a/2.mp4' },
    { key: 'listings/a/3.jpg', kind: 'photo', url: 'https://cdn.example/listings/a/3.jpg' },
  ],
  checks: ['photos', 'ownership', 'contacts'],
};

describe('toListingDetail', () => {
  it('turns the public listing into the page’s shape', () => {
    const l = toListingDetail(apiDetail);
    expect(l.rent).toBe(350_000_000);
    expect(l.type).toBe('house');
    expect(l.fees).toEqual({ serviceCharge: 0, cautionDeposit: 50_000_000, legalFee: 0 });
    expect(l.photos.map((p) => p.key)).toEqual(['listings/a/1.jpg', 'listings/a/3.jpg']);
    expect(l.coverPhoto.url).toBe('https://cdn.example/listings/a/1.jpg');
    // Known checks only, in the page's order.
    expect(l.checks.map((c) => c.key)).toEqual(['ownership', 'photos']);
    expect(l.availableFrom).toBe('2026-12-01');
    expect(l.available).toBe(true);
    expect(l.isSample).toBe(false);
  });

  it('falls back to the placeholder photo and marks reserved homes unavailable', () => {
    const l = toListingDetail({ ...apiDetail, media: [], status: 'reserved', landlordFirstName: null });
    expect(l.photos).toEqual([{ key: '', url: NO_PHOTO, alt: apiDetail.title }]);
    expect(l.available).toBe(false);
    expect(l.landlordFirstName).toBe('The landlord');
    expect(l.availability).toBe('reserved');
  });

  it('labels homes by whether a tenant can still take them', () => {
    expect(toListingDetail(apiDetail).availability).toBe('available');
    expect(toListingDetail({ ...apiDetail, status: 'rented' })).toMatchObject({ availability: 'rented', available: false });
  });
});

describe('toSearchResult', () => {
  it('maps the cards and keeps the total and cursor', () => {
    const r = toSearchResult({ items: [{ ...apiDetail, coverUrl: 'https://cdn.example/c.jpg' }], total: 31, nextCursor: 'eyJ2Ijox' });
    expect(r.total).toBe(31);
    expect(r.nextCursor).toBe('eyJ2Ijox');
    expect(r.items[0]).toMatchObject({ rent: 350_000_000, coverPhoto: { url: 'https://cdn.example/c.jpg' } });
  });
});
