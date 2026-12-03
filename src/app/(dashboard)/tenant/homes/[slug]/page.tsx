import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ListingDetailView, listingMetadata, ListingSkeleton } from '@/components/homes/listing-detail';
import { requireTenant } from '@/lib/dal';

type Props = PageProps<'/tenant/homes/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { ...(await listingMetadata((await params).slug)), robots: { index: false } };
}

/** One home inside the tenant dashboard: book, inspect or save it without leaving the dashboard. */
export default function TenantListingPage({ params }: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Listing params={params} />
    </Suspense>
  );
}

async function Listing({ params }: Pick<Props, 'params'>) {
  const { slug } = await params;
  await requireTenant(`/tenant/homes/${slug}`);
  return <ListingDetailView params={params} base="/tenant/homes" />;
}
