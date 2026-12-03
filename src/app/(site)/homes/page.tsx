import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HomeSearchResults, HomeSearchSkeleton } from '@/components/homes/home-search';
import { container } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Find a verified home',
  description: 'Search verified homes for rent in Nigeria. Every listing is checked, and your rent is held until you move in.',
};

/** Public search. Signed-in tenants search inside their dashboard at /tenant/homes. */
export default function HomesPage({ searchParams }: PageProps<'/homes'>) {
  return (
    <div className={`${container} flex flex-col gap-6 py-8`}>
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-heading">Find a verified home</h1>
        <p className="mt-1 text-muted">Verified homes for rent across Nigeria. Every one has been checked by our team.</p>
      </div>
      <Suspense fallback={<HomeSearchSkeleton />}>
        <HomeSearchResults searchParams={searchParams} base="/homes" />
      </Suspense>
    </div>
  );
}
