import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { inListingFilter, LISTING_FILTERS, type ListingFilter, ListingRow, parseListingFilter } from '@/components/dashboard/landlord-bits';
import { PanelSkeleton } from '@/components/skeletons';
import { btn, card, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import { requireLandlord } from '@/lib/dal';

export const metadata: Metadata = { title: 'Your listings', robots: { index: false } };

export default function LandlordListingsPage({ searchParams }: PageProps<'/landlord/listings'>) {
  return (
    <Suspense fallback={<PanelSkeleton rows={5} />}>
      <Listings searchParams={searchParams} />
    </Suspense>
  );
}

async function Listings({ searchParams }: Pick<PageProps<'/landlord/listings'>, 'searchParams'>) {
  const [{ token }, sp] = await Promise.all([requireLandlord('/landlord/listings'), searchParams]);
  const listings = await api.myListings(token);
  const filter = parseListingFilter(sp.status);
  const shown = listings.filter((l) => inListingFilter(filter, l));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">Your listings</h1>
          <p className="text-muted">Every home you’ve added, and where each one is in review.</p>
        </div>
        <Link href="/landlord/listings/new" className={btn.accent}>
          + Add a listing
        </Link>
      </div>

      {listings.length === 0 ? (
        <EmptyState title="No listings yet" action={<Link href="/landlord/listings/new" className={btn.primary}>Add your first listing</Link>}>
          It takes about 10 minutes. Have your photos and ownership documents ready.
        </EmptyState>
      ) : (
        <>
          <nav aria-label="Filter listings" className="flex flex-wrap gap-2">
            {(Object.keys(LISTING_FILTERS) as ListingFilter[]).map((key) => {
              const count = listings.filter((l) => inListingFilter(key, l)).length;
              if (key !== 'all' && count === 0) return null;
              const on = key === filter;
              return (
                <Link
                  key={key}
                  href={key === 'all' ? '/landlord/listings' : `/landlord/listings?status=${key}`}
                  scroll={false}
                  aria-current={on ? 'true' : undefined}
                  className={`rounded-full border px-3.5 py-1.5 text-[13px] transition-colors ${
                    on ? 'border-navy bg-navy font-semibold text-white' : 'border-border bg-surface text-text hover:border-primary hover:text-primary'
                  }`}
                >
                  {LISTING_FILTERS[key].label} {count}
                </Link>
              );
            })}
          </nav>
          {shown.length === 0 ? (
            <p className={`${card} p-5 text-sm text-muted`}>No listings with this status.</p>
          ) : (
            <ul className={`${card} divide-y divide-border`}>
              {shown.map((l) => (
                <li key={l.id}>
                  <ListingRow listing={l} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
