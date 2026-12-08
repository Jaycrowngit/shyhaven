import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { RentalCard } from '@/components/dashboard/rental-card';
import { PanelSkeleton } from '@/components/skeletons';
import { btn, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import { requireTenant } from '@/lib/dal';
import { ACTIVE_BOOKING } from '@/lib/tenant';

export const metadata: Metadata = { title: 'My rentals', robots: { index: false } };

export default function MyRentalsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={3} />}>
      <Rentals />
    </Suspense>
  );
}

async function Rentals() {
  const { token } = await requireTenant('/tenant/bookings');
  const bookings = await api.myBookings(token);
  const byNewest = [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const active = byNewest.filter((b) => ACTIVE_BOOKING.includes(b.status));
  const past = byNewest.filter((b) => !ACTIVE_BOOKING.includes(b.status));

  return (
    <div className="flex flex-col gap-7">
      <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">My rentals</h1>

      {bookings.length === 0 ? (
        <EmptyState title="No rentals yet" action={<Link href="/tenant/homes" className={btn.primary}>Browse verified homes</Link>}>
          When you book a home, you’ll follow each step here, from payment to move-in.
        </EmptyState>
      ) : (
        <>
          {active.length > 0 && (
            <ul aria-label="Current rentals" className="grid gap-3 xl:grid-cols-2">
              {active.map((b) => (
                <li key={b.id}>
                  <RentalCard booking={b} />
                </li>
              ))}
            </ul>
          )}

          {past.length > 0 && (
            <section aria-labelledby="past" className="flex flex-col gap-3">
              <h2 id="past" className="font-display text-lg font-bold text-heading">
                Earlier
              </h2>
              <ul className="grid gap-3 xl:grid-cols-2">
                {past.map((b) => (
                  <li key={b.id}>
                    <RentalCard booking={b} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
