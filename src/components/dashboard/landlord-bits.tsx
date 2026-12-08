import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { respondToInspectionAction } from '@/app/actions/landlord';
import { ActionButton } from '@/components/action-button';
import { Badge, btn, card } from '@/components/ui';
import type { ListingStatus } from '@/lib/domain';
import { formatDateTime, formatMoney, INSPECTION_STATUS_UI, LISTING_STATUS_UI, dateChip } from '@/lib/format';
import type { LandlordInspection, OwnListing } from '@/lib/types';
import { DateChip } from './date-chip';

/** Listing filters, as `?status=…` on the Listings page. */
export const LISTING_FILTERS = {
  all: { label: 'All', statuses: null },
  live: { label: 'Live', statuses: ['published'] },
  reserved: { label: 'Reserved', statuses: ['reserved', 'rented'] },
  'needs-you': { label: 'Needs you', statuses: ['draft', 'changes_requested'] },
  review: { label: 'In review', statuses: ['submitted', 'in_review'] },
  other: { label: 'Paused or closed', statuses: ['paused', 'rejected', 'archived'] },
} as const satisfies Record<string, { label: string; statuses: readonly ListingStatus[] | null }>;
export type ListingFilter = keyof typeof LISTING_FILTERS;

export const parseListingFilter = (value: unknown): ListingFilter =>
  typeof value === 'string' && value in LISTING_FILTERS ? (value as ListingFilter) : 'all';

export function inListingFilter(filter: ListingFilter, l: OwnListing): boolean {
  const statuses = LISTING_FILTERS[filter].statuses as readonly ListingStatus[] | null;
  return !statuses || statuses.includes(l.status);
}

/** One rent figure with a coloured dot: held (blue), released (amber), paid (teal). */
export function MoneyTile({ dot, label, value, children }: { dot: string; label: string; value: string; children: ReactNode }) {
  return (
    <div className={`${card} flex flex-col gap-1.5 p-5`}>
      <dt className="flex items-center gap-2 text-sm text-muted">
        <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />
        {label}
      </dt>
      <dd className="font-display text-2xl font-extrabold text-heading tabular-nums">{value}</dd>
      <dd className="text-[13px] text-muted">{children}</dd>
    </div>
  );
}

export function ListingRow({ listing: l }: { listing: OwnListing }) {
  const s = LISTING_STATUS_UI[l.status];
  return (
    <div className="relative flex items-center gap-3 p-3 hover:bg-bg">
      <div className="relative h-14 w-[72px] shrink-0 overflow-hidden rounded-lg bg-border/40">
        {l.photos[0] && <Image src={l.photos[0].url} alt="" fill sizes="72px" className="object-cover" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link href={`/landlord/listings/${l.id}`} className="truncate font-semibold after:absolute after:inset-0">
          {l.title || 'Untitled listing'}
        </Link>
        <p className="truncate text-[13px] text-muted">
          {[l.area, l.city].filter(Boolean).join(', ')} · {formatMoney(l.rent)} / year
        </p>
      </div>
      <Badge tone={s.tone} className="shrink-0">
        {s.label}
      </Badge>
    </div>
  );
}

/**
 * An inspection with the landlord's actions for its state: a new request can be confirmed or declined, a confirmed
 * upcoming visit cancelled, and a confirmed visit that has happened marked as visited or missed.
 */
export function InspectionItem({ inspection: i, now, compact = false }: { inspection: LandlordInspection; now: Date; compact?: boolean }) {
  const s = INSPECTION_STATUS_UI[i.status];
  const happened = Date.parse(i.slotAt) <= now.getTime();
  const answer = (decision: Parameters<typeof respondToInspectionAction>[1]) => respondToInspectionAction.bind(null, i.id, decision);
  const small = `${btn.small}`;
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <DateChip iso={i.slotAt} muted={happened || i.status === 'cancelled'} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="font-semibold">
            {i.tenantFirstName} · {dateChip(i.slotAt).time}
            <span className="sr-only"> on {formatDateTime(i.slotAt)}</span>
          </p>
          <Link href={`/landlord/listings/${i.listing.id}`} className="truncate text-sm text-muted hover:text-primary">
            {i.listing.title}
          </Link>
        </div>
        <Badge tone={i.status === 'requested' && !happened ? 'info' : s.tone} className="shrink-0">
          {i.status === 'requested' && !happened ? 'New request' : s.label}
        </Badge>
      </div>
      {i.status === 'requested' && !happened && (
        <div className="flex flex-wrap gap-2">
          <ActionButton action={answer('confirm')} className={`${btn.primary} ${small}`} pendingLabel="Confirming…">
            Confirm visit
          </ActionButton>
          <ActionButton action={answer('decline')} className={`${btn.secondary} ${small}`} pendingLabel="Declining…">
            Can’t make it
          </ActionButton>
        </div>
      )}
      {!compact && i.status === 'confirmed' && !happened && (
        <div className="flex flex-wrap gap-2">
          <ActionButton action={answer('decline')} className={`${btn.danger} ${small}`} pendingLabel="Cancelling…">
            Cancel visit
          </ActionButton>
        </div>
      )}
      {!compact && i.status === 'confirmed' && happened && (
        <div className="flex flex-wrap gap-2">
          <ActionButton action={answer('done')} className={`${btn.secondary} ${small}`} pendingLabel="Saving…">
            Tenant came
          </ActionButton>
          <ActionButton action={answer('no_show')} className={`${btn.secondary} ${small}`} pendingLabel="Saving…">
            Didn’t show up
          </ActionButton>
        </div>
      )}
    </div>
  );
}
