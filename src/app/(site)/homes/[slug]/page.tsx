import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ListingDetailView, listingMetadata, ListingSkeleton } from '@/components/homes/listing-detail';
import { container } from '@/components/ui';

type Props = PageProps<'/homes/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return listingMetadata((await params).slug);
}

/** The public listing page. Signed-in tenants see the same page inside their dashboard at /tenant/homes/[slug]. */
export default function ListingPage({ params }: Props) {
  return (
    <div className={`${container} py-6 sm:py-8`}>
      <Suspense fallback={<ListingSkeleton />}>
        <ListingDetailView params={params} base="/homes" />
      </Suspense>
    </div>
  );
}
