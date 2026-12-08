import Form from 'next/form';
import Link from 'next/link';
import { ListingGrid } from '@/components/listing-card';
import { GridSkeleton } from '@/components/skeletons';
import { btn, EmptyState, input, Skeleton } from '@/components/ui';
import { getCities, searchListings } from '@/lib/dal';
import { LISTING_TYPE_LABEL } from '@/lib/format';
import { parseSearchParams, toQueryString } from '@/lib/search-params';
import { LISTING_TYPES, type SearchParams } from '@/lib/types';
import type { HomesBase } from './listing-detail';

/** Search filters and results. Used on the public site (/homes) and in the tenant dashboard (/tenant/homes). */
export function HomeSearchSkeleton() {
  return (
    <>
      <Skeleton className="h-[74px] w-full" />
      <GridSkeleton />
    </>
  );
}

export async function HomeSearchResults({ searchParams, base }: { searchParams: Promise<Record<string, string | string[] | undefined>>; base: HomesBase }) {
  // Cheapest homes first unless the renter picks another order.
  const parsed = parseSearchParams(await searchParams);
  const params = { ...parsed, sort: parsed.sort ?? ('price_asc' as const) };
  const [result, cities] = await Promise.all([searchListings(params), getCities()]);
  const hasFilters = Boolean(params.q || params.city || params.type || params.minBeds || params.maxRent);

  return (
    <>
      <Filters params={params} cities={cities} base={base} />
      <div className="flex items-center justify-between gap-4" aria-live="polite">
        <p className="text-sm text-muted">
          {result.total === 0
            ? 'No homes match'
            : `${result.total} verified home${result.total === 1 ? '' : 's'}${params.q ? ` for “${params.q}”` : ''}`}
        </p>
        {hasFilters && (
          <Link href={base} className="text-sm font-medium text-primary hover:underline">
            Clear filters
          </Link>
        )}
      </div>
      {result.items.length ? (
        <ListingGrid listings={result.items} priorityCount={3} base={base} />
      ) : (
        <EmptyState
          title="No homes match your search yet"
          action={
            <Link href={base} className={btn.secondary}>
              See all homes
            </Link>
          }
        >
          Try a nearby area, a higher budget or fewer bedrooms. New homes are verified every day.
        </EmptyState>
      )}
      {/* The API pages with opaque cursors, which only go forward, so "back" returns to the first page. */}
      {(params.cursor || result.nextCursor) && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-4 pt-2">
          {params.cursor ? (
            <Link href={`${base}${toQueryString({ ...params, cursor: undefined })}`} className={btn.secondary}>
              First page
            </Link>
          ) : (
            <span />
          )}
          {result.nextCursor ? (
            <Link href={`${base}${toQueryString({ ...params, cursor: result.nextCursor })}`} className={btn.secondary}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

function Filters({ params, cities, base }: { params: SearchParams; cities: string[]; base: HomesBase }) {
  const select = `${input} pr-8`;
  return (
    <div className="@container">
      <Form action={base} role="search" className="grid grid-cols-2 gap-2 rounded-[14px] border border-border bg-surface p-3 sm:gap-3 @2xl:grid-cols-4 @5xl:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_1fr_auto]">
        {/* Phones: keyword and Search span the width, the five dropdowns sit two to a row. */}
        <div className="col-span-2 @5xl:col-span-1">
          <label htmlFor="f-q" className="sr-only">Area, city or keyword</label>
          <input id="f-q" name="q" defaultValue={params.q} placeholder="Area, city or keyword" className={input} />
        </div>
        <div>
          <label htmlFor="f-city" className="sr-only">City</label>
          <select id="f-city" name="city" defaultValue={params.city ?? ''} className={select}>
            <option value="">Any city</option>
            {cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-type" className="sr-only">Type of home</label>
          <select id="f-type" name="type" defaultValue={params.type ?? ''} className={select}>
            <option value="">Any type</option>
            {LISTING_TYPES.map((t) => (
              <option key={t} value={t}>{LISTING_TYPE_LABEL[t]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-beds" className="sr-only">Bedrooms</label>
          <select id="f-beds" name="minBeds" defaultValue={params.minBeds?.toString() ?? ''} className={select}>
            <option value="">Any beds</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>{n}+ beds</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-rent" className="sr-only">Maximum rent per year</label>
          <select id="f-rent" name="maxRent" defaultValue={params.maxRent?.toString() ?? ''} className={select}>
            <option value="">Any price</option>
            {[300_000, 400_000, 500_000, 600_000, 800_000, 1_000_000].map((n) => (
              <option key={n} value={n}>Up to ₦{n.toLocaleString('en-NG')} / yr</option>
            ))}
          </select>
        </div>
        <div className="col-span-2 @2xl:col-span-1">
          <label htmlFor="f-sort" className="sr-only">Sort by</label>
          <select id="f-sort" name="sort" defaultValue={params.sort} className={select}>
            <option value="price_asc">Lowest price</option>
            <option value="newest">Newest</option>
            <option value="price_desc">Highest price</option>
          </select>
        </div>
        <button type="submit" className={`${btn.accent} col-span-2 @2xl:col-span-1`}>
          Search
        </button>
      </Form>
    </div>
  );
}
