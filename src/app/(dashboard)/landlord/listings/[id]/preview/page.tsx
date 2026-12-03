import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ListingDetailView, ListingSkeleton } from '@/components/homes/listing-detail';
import { api, isApiError } from '@/lib/api';
import { requireLandlord } from '@/lib/dal';
import type { OwnListing } from '@/lib/types';

export const metadata: Metadata = { title: 'Listing preview', robots: { index: false } };

/** A landlord's own live listing as tenants see it, without leaving the landlord dashboard. */
export default function ListingPreviewPage({ params }: PageProps<'/landlord/listings/[id]/preview'>) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Preview params={params} />
    </Suspense>
  );
}

async function Preview({ params }: Pick<PageProps<'/landlord/listings/[id]/preview'>, 'params'>) {
  const { id } = await params;
  const { token } = await requireLandlord(`/landlord/listings/${id}/preview`);
  let listing: OwnListing;
  try {
    // Only the owner gets this far: the API returns not found for anyone else's listing.
    listing = await api.myListing(token, id);
  } catch (e) {
    if (isApiError(e) && e.code === 'not_found') notFound();
    throw e;
  }
  // Tenants only see published homes, so there is nothing to preview before that.
  if (listing.status !== 'published') notFound();

  return (
    <>
      <Link href={`/landlord/listings/${id}`} className="text-sm text-muted hover:text-primary">
        ← Back to your listing
      </Link>
      <ListingDetailView params={Promise.resolve({ slug: listing.slug })} base="preview" />
    </>
  );
}
