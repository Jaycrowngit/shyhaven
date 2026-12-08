import Image from 'next/image';
import Link from 'next/link';
import { Badge, card, CheckIcon } from '@/components/ui';
import { BOOKING_STATUS_UI, formatDate, formatMoney } from '@/lib/format';
import { bookingProgress } from '@/lib/tenant';
import type { Booking } from '@/lib/types';

const STEPS = ['Booked', 'Paid', 'Moved in'] as const;

/**
 * A tenant's booking: photo, status, amount and the Booked → Paid → Moved in tracker.
 * `flat`: a row inside a dashboard panel, with no card border of its own.
 */
export function RentalCard({ booking: b, flat = false }: { booking: Booking; flat?: boolean }) {
  const s = BOOKING_STATUS_UI[b.status];
  const at = bookingProgress(b.status);
  return (
    <article className={`relative flex gap-4 ${flat ? 'p-4 hover:bg-bg' : `${card} p-3.5 hover:border-primary`}`}>
      <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-[10px] bg-border/40 sm:h-28 sm:w-36">
        <Image src={b.listing.coverPhoto.url} alt="" fill sizes="(min-width: 640px) 144px, 112px" className="object-cover" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="min-w-0 font-semibold">
            <Link href={`/tenant/bookings/${b.id}`} className="after:absolute after:inset-0">
              {b.listing.title}
            </Link>
          </h3>
          <Badge tone={s.tone} className="shrink-0">
            {s.label}
          </Badge>
        </div>
        <p className="text-sm text-muted">
          {[b.listing.area, b.listing.city].filter(Boolean).join(', ')} · Move-in {formatDate(b.moveInDate)}
        </p>
        <p className="text-sm">
          <b className="tabular-nums">{formatMoney(b.price.tenantTotal, b.currency)}</b>
          {b.price.cautionDeposit > 0 && <span className="text-muted"> incl. caution deposit</span>}
        </p>
        {at !== null && (
          <ol className="mt-1 grid grid-cols-3 gap-2" aria-label="Progress">
            {STEPS.map((label, i) => {
              const done = i < at;
              const current = i === at;
              return (
                <li key={label} className="flex flex-col gap-1.5" aria-current={current ? 'step' : undefined}>
                  <span className={`h-1.5 rounded-full ${done ? 'bg-verified' : current ? 'bg-primary' : 'bg-border'}`} />
                  <span className={`flex items-center gap-1 text-xs ${done || current ? 'font-medium text-text' : 'text-muted'}`}>
                    {done && <CheckIcon className="h-3 w-3 text-verified" />}
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </article>
  );
}
