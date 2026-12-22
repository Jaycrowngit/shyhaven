import { beforeEach, describe, expect, it, vi } from 'vitest';

// A cookie jar standing in for next/headers, shared across calls like one browser's cookies.
const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));

const { sampleActivity: demo, isSampleBooking, isSampleListing } = await import('./sample-activity');
const { mockApi } = await import('./mock');

const tokenFor = (sub: string) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
const BOLA = tokenFor('u_bola');
const AMAKA = tokenFor('u_amaka');

describe('sample-home demo for tenants', () => {
  beforeEach(() => jar.clear());

  it('starts every tenant with saved homes and inspections, still looking for a home', async () => {
    expect((await demo.savedListings(BOLA)).map((l) => l.id)).toEqual(['l_kubwa', 'l_bodija', 'l_yaba']);
    expect((await demo.myInspections(BOLA)).map((i) => i.status)).toEqual(['confirmed', 'requested', 'done']);
    expect(await demo.myBookings(BOLA)).toEqual([]);
    expect(await demo.myMaintenance(BOLA)).toEqual([]);
  });

  it('saves and unsaves sample homes, kept per account', async () => {
    await demo.setSaved(BOLA, 'l_enugu', true);
    await demo.setSaved(BOLA, 'l_yaba', false);
    expect((await demo.savedListings(BOLA)).map((l) => l.id)).toEqual(['l_enugu', 'l_kubwa', 'l_bodija']);
    // Another account in the same browser doesn't see Bola's demo.
    expect((await demo.savedListings(AMAKA)).map((l) => l.id)).toEqual(['l_kubwa', 'l_bodija', 'l_yaba']);
  });

  it('books one inspection per home, only at an open slot', async () => {
    const [slot] = await mockApi.inspectionSlots('l_enugu');
    await expect(demo.requestInspection(BOLA, { listingId: 'l_enugu', slotAt: '2020-01-01T09:00:00.000Z' })).rejects.toThrow(/Pick another slot/);
    const inspection = await demo.requestInspection(BOLA, { listingId: 'l_enugu', slotAt: slot! });
    expect(inspection).toMatchObject({ status: 'requested', listing: { id: 'l_enugu' } });
    await expect(demo.requestInspection(BOLA, { listingId: 'l_enugu', slotAt: slot! })).rejects.toThrow(/already have an inspection/);
    expect(await demo.myInspections(BOLA)).toHaveLength(4);
  });

  it('rents a sample home: book, pretend-pay, confirm move-in', async () => {
    const listingId = 'l_enugu';
    const moveIn = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
    const booking = await demo.createBooking(BOLA, { listingId, moveInDate: moveIn });
    expect(isSampleBooking(booking.id)).toBe(true);
    expect(booking).toMatchObject({ status: 'pending_payment', address: null, landlordContact: null });

    const { checkoutUrl } = await demo.initPayment(BOLA, booking.id);
    expect(checkoutUrl).toBe(`/tenant/bookings/${booking.id}?payment=done`);
    const paid = await demo.getBooking(BOLA, booking.id);
    expect(paid.status).toBe('paid_held');
    expect(paid.address).toBeTruthy();
    await expect(demo.initPayment(BOLA, booking.id)).rejects.toThrow(/already paid/);

    expect((await demo.confirmMoveIn(BOLA, booking.id)).status).toBe('released');
    expect(await demo.myBookings(BOLA)).toHaveLength(1);
  });

  it('takes repair requests once a sample home is paid for, and moves them along', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-21T09:00:00Z'));
      const moveIn = '2027-01-10';
      const booking = await demo.createBooking(BOLA, { listingId: 'l_enugu', moveInDate: moveIn });
      const repair = { category: 'plumbing' as const, urgency: 'soon' as const, details: 'The kitchen tap drips all night long.' };
      await expect(demo.requestMaintenance(BOLA, booking.id, repair)).rejects.toThrow(/once the rent for this home is paid/);
      await demo.initPayment(BOLA, booking.id);

      const sent = await demo.requestMaintenance(BOLA, booking.id, repair);
      expect(sent).toMatchObject({ status: 'received', visitAt: null, listing: { id: 'l_enugu' } });
      // Two minutes later the demo team has booked a visit for 10 am the next day (Lagos time)…
      vi.setSystemTime(new Date('2026-12-21T09:03:00Z'));
      expect((await demo.myMaintenance(BOLA))[0]).toMatchObject({ status: 'scheduled', visitAt: '2026-12-22T09:00:00.000Z' });
      // …and once that visit is over, it's fixed.
      vi.setSystemTime(new Date('2026-12-22T12:00:00Z'));
      expect((await demo.myMaintenance(BOLA))[0]!.status).toBe('resolved');
      await expect(demo.cancelMaintenance(BOLA, sent.id)).rejects.toThrow(/already closed/);

      const another = await demo.requestMaintenance(BOLA, booking.id, { ...repair, category: 'electrical' });
      await demo.cancelMaintenance(BOLA, another.id);
      expect((await demo.myMaintenance(BOLA)).map((m) => m.status)).toEqual(['cancelled', 'resolved']);
      expect(await demo.myMaintenance(AMAKA)).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('only covers sample homes and its own bookings', async () => {
    expect(isSampleListing('l_yaba')).toBe(true);
    expect(isSampleListing('6b7c7f0e-0c4b-4c1e-9d55-000000000001')).toBe(false);
    expect(isSampleBooking('b_123')).toBe(false);
    await expect(demo.setSaved(BOLA, 'not-a-sample', true)).rejects.toThrow(/not found/);
    await expect(demo.getBooking(AMAKA, 'demo_bk_nope')).rejects.toThrow(/not found/);
  });
});
