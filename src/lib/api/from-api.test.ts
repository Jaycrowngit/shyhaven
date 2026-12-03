import { describe, expect, it } from 'vitest';
import { toOwnListing, type ApiOwnListing } from './from-api';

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
