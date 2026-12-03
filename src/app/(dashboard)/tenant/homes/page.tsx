import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HomeSearchResults, HomeSearchSkeleton } from '@/components/homes/home-search';
import { PageHeader } from '@/components/ui';
import { requireTenant } from '@/lib/dal';

export const metadata: Metadata = { title: 'Find a home', robots: { index: false } };

/** Search inside the tenant dashboard, so tenants never leave it to browse. Same results as the public /homes. */
export default function TenantHomesPage({ searchParams }: PageProps<'/tenant/homes'>) {
  return (
    <>
      <PageHeader title="Find a home">Verified homes for rent across Nigeria. Every one has been checked by our team.</PageHeader>
      <Suspense fallback={<HomeSearchSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: Pick<PageProps<'/tenant/homes'>, 'searchParams'>) {
  await requireTenant('/tenant/homes');
  return <HomeSearchResults searchParams={searchParams} base="/tenant/homes" />;
}
