import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ConfirmMoveIn, DisputeForm, ExpiryCountdown, PayForm } from '@/components/booking-actions';
import { Alert, Badge, btn, card, CheckIcon, LockIcon, ShieldIcon, Skeleton } from '@/components/ui';
import { api, isApiError } from '@/lib/api';
import { requireTenant } from '@/lib/dal';
import { BOOKING_STATUS_UI, formatDate, formatDateTime, formatMoney, timeUntil } from '@/lib/format';
import { lagosDate } from '@/lib/tenant';
import type { Booking } from '@/lib/types';

export const metadata: Metadata = { title: 'Your booking', robots: { index: false } };

export default function BookingPage({ params, searchParams }: PageProps<'/tenant/bookings/[id]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-[480px] w-full" />}>
      <BookingView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BookingView({ params, searchParams }: Pick<PageProps<'/tenant/bookings/[id]'>, 'params' | 'searchParams'>) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { token } = await requireTenant(`/tenant/bookings/${id}`);
  let booking: Booking;
  try {
    booking = await api.getBooking(token, id);
  } catch (e) {
    if (isApiError(e) && e.code === 'not_found') notFound();
    throw e;
  }
  const now = new Date();
  const status = BOOKING_STATUS_UI[booking.status];
  const total = formatMoney(booking.price.tenantTotal, booking.currency);
  const movedIn = booking.moveInDate <= lagosDate(now);
  const actionable = booking.status === 'pending_payment' || booking.status === 'paid_held';

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/tenant" className="hover:text-primary">
          Dashboard
        </Link>{' '}
        / <span className="text-text">{booking.listing.title}</span>
      </nav>

      {booking.listing.isSample && (
        <Alert tone="info">This is a sample booking, to show how renting works. Paying here is pretend: no money moves and the landlord details aren’t real.</Alert>
      )}
      {sp.payment === 'failed' && booking.status === 'pending_payment' && (
        <Alert tone="danger">Your payment didn’t go through and you haven’t been charged. You can try again below.</Alert>
      )}
      {sp.payment === 'done' && booking.status === 'paid_held' && (
        <Alert tone="verified">
          <strong>Payment received.</strong> We’re holding your rent safely until you move in.{!booking.listing.isSample && ' We’ve sent you a receipt.'}
        </Alert>
      )}
      {booking.status === 'refunded' && (
        <Alert tone="info">This home was reserved by someone else before your payment completed. We’ve refunded you in full.</Alert>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">{booking.listing.title}</h1>
          <p className="text-sm text-muted">
            {booking.listing.area}, {booking.listing.city} · Booked {formatDate(booking.createdAt)} · Move-in {formatDate(booking.moveInDate)}
          </p>
        </div>
        <Badge tone={status.tone} className="px-3 py-1 text-[13px]">
          {status.label}
        </Badge>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-border/40">
            <Image src={booking.listing.coverPhoto.url} alt={booking.listing.coverPhoto.alt} fill sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" priority />
            <Link
              href={`/tenant/homes/${booking.listing.slug}`}
              className="absolute right-3 bottom-3 rounded-[10px] bg-surface/95 px-3 py-2 text-sm font-semibold text-text shadow-sm hover:text-primary"
            >
              View listing
            </Link>
          </div>

          <section
            aria-labelledby="next"
            className={`flex flex-col gap-4 rounded-2xl border bg-surface p-6 ${actionable ? 'border-primary' : 'border-border'}`}
          >
            <h2 id="next" className="font-display text-xl font-extrabold text-heading">
              {headingFor(booking, movedIn)}
            </h2>
            <NextStep booking={booking} total={total} now={now} />
          </section>

          <section aria-labelledby="timeline" className={`${card} p-6`}>
            <h2 id="timeline" className="font-display text-lg font-bold text-heading">
              Timeline
            </h2>
            <Timeline booking={booking} movedIn={movedIn} />
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="price" className={`${card} p-6`}>
            <h2 id="price" className="font-display text-lg font-bold text-heading">
              {booking.paidAt ? 'What you paid' : 'What you’ll pay'}
            </h2>
            <dl className="mt-4 flex flex-col gap-2.5 text-[15px]">
              <Row label="Rent for 1 year" value={formatMoney(booking.price.rent)} />
              <Row label="Caution deposit" value={formatMoney(booking.price.cautionDeposit)} />
              <Row label="SkyHaven fee" value={formatMoney(booking.price.tenantFee)} />
              <div className="mt-1 flex justify-between border-t border-border pt-3">
                <dt className="font-semibold">Total</dt>
                <dd className="font-display text-lg font-extrabold text-heading tabular-nums">{total}</dd>
              </div>
            </dl>
            {booking.paidAt && (booking.status === 'paid_held' || booking.status === 'disputed') && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-verified">
                <ShieldIcon className="h-4 w-4" /> Held by SkyHaven since {formatDate(booking.paidAt)}
              </p>
            )}
            {booking.paidAt && booking.status === 'released' && <p className="mt-4 text-sm text-muted">Paid {formatDateTime(booking.paidAt)}</p>}
          </section>

          {booking.address && booking.landlordContact ? (
            <section aria-labelledby="contact" className={`${card} flex flex-col gap-4 p-6`}>
              <div>
                <h2 id="contact" className="font-display text-lg font-bold text-heading">
                  Address and landlord
                </h2>
                <p className="mt-1 text-xs text-muted">Shared because your payment is confirmed.</p>
              </div>
              <div>
                <p className="text-sm text-muted">Address</p>
                <p className="font-semibold">{booking.address}</p>
              </div>
              <div>
                <p className="text-sm text-muted">Landlord</p>
                <p className="font-semibold">
                  {booking.landlordContact.name} ·{' '}
                  <a href={`tel:${booking.landlordContact.phone}`} className="text-primary hover:underline">
                    {booking.landlordContact.phone}
                  </a>
                </p>
              </div>
              <p className="text-xs leading-relaxed text-muted">Never pay the landlord directly. Payments outside SkyHaven are not protected.</p>
            </section>
          ) : (
            <section aria-labelledby="contact" className="flex flex-col gap-2 rounded-2xl border border-dashed border-border p-6">
              <h2 id="contact" className="flex items-center gap-2 font-semibold">
                <LockIcon className="h-4 w-4 text-muted" /> Address and landlord
              </h2>
              <p className="text-sm text-muted">The exact address and the landlord’s phone number appear here once your payment is confirmed.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function headingFor(b: Booking, movedIn: boolean): string {
  switch (b.status) {
    case 'pending_payment':
      return 'Pay to reserve this home';
    case 'paid_held':
      return movedIn ? 'Have you moved in?' : 'Getting ready to move in';
    case 'disputed':
      return 'We’re reviewing your report';
    case 'released':
      return 'You’ve moved in';
    case 'expired':
      return 'The payment window closed';
    default:
      return 'This booking is closed';
  }
}

async function NextStep({ booking, total, now }: { booking: Booking; total: string; now: Date }) {
  switch (booking.status) {
    case 'pending_payment':
      return (
        <>
          <ExpiryCountdown expiresAt={booking.expiresAt!} />
          <PayForm bookingId={booking.id} idempotencyKey={crypto.randomUUID()} amountLabel={total} />
        </>
      );
    case 'paid_held':
      return (
        <>
          <p className="text-[15px] leading-relaxed text-muted">
            Collect the keys from the landlord. When you’re in and the home matches the listing, confirm below and we pay your landlord. If something is
            wrong, report it and we keep holding your money while our team sorts it out.
          </p>
          {booking.autoReleaseAt && (
            <p className="rounded-[10px] bg-accent/15 px-3.5 py-2.5 text-sm">
              Automatic release to the landlord: <strong>{formatDateTime(booking.autoReleaseAt)}</strong> (in {timeUntil(booking.autoReleaseAt, now)})
            </p>
          )}
          <ConfirmMoveIn bookingId={booking.id} />
          <DisputeForm bookingId={booking.id} />
        </>
      );
    case 'disputed':
      return (
        <p className="text-[15px] leading-relaxed text-muted">
          You reported a problem on {formatDate(booking.dispute!.openedAt)}. The payment to the landlord is paused while our team reviews it. We’ll contact
          you within 24 hours.
        </p>
      );
    case 'released':
      return (
        <p className="flex items-start gap-2 text-[15px]">
          <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-verified" /> You confirmed your move-in and the rent was released on{' '}
          {formatDate(booking.releasedAt!)}. Enjoy your new home.
        </p>
      );
    case 'expired':
      return (
        <>
          <p className="text-[15px] text-muted">The 30-minute payment window closed, so we released the home. If it’s still available you can start again.</p>
          <Link href={`/tenant/homes/${booking.listing.slug}`} className={`${btn.secondary} self-start`}>
            Back to the listing
          </Link>
        </>
      );
    default:
      return <p className="text-[15px] text-muted">Nothing more to do here.</p>;
  }
}

type StepState = 'done' | 'current' | 'upcoming';

/** The booking's real dates, in order, with where it stands now. */
function timelineSteps(b: Booking, movedIn: boolean): { label: string; detail: string; state: StepState }[] {
  const steps: { label: string; detail: string; state: StepState }[] = [{ label: 'Booking created', detail: formatDateTime(b.createdAt), state: 'done' }];
  if (['expired', 'refunded', 'cancelled'].includes(b.status)) {
    steps.push({ label: BOOKING_STATUS_UI[b.status].label, detail: 'This booking ended before move-in.', state: 'done' });
    return steps;
  }
  steps.push(
    b.paidAt
      ? { label: 'Payment received, held by SkyHaven', detail: formatDateTime(b.paidAt), state: 'done' }
      : { label: 'Pay to reserve', detail: b.expiresAt ? `Before ${formatDateTime(b.expiresAt)}` : 'Waiting for payment', state: 'current' },
  );
  steps.push({
    label: 'Move-in day',
    detail: `${formatDate(b.moveInDate)}${b.paidAt ? ' · address and landlord contact shared' : ''}`,
    state: b.paidAt && movedIn ? 'done' : 'upcoming',
  });
  if (b.dispute) steps.push({ label: 'You reported a problem', detail: formatDateTime(b.dispute.openedAt), state: b.dispute.status === 'resolved' ? 'done' : 'current' });
  if (b.status === 'released') {
    steps.push({ label: 'Move-in confirmed, landlord paid', detail: formatDateTime(b.releasedAt!), state: 'done' });
  } else if (b.status === 'paid_held') {
    steps.push({
      label: 'Confirm move-in',
      detail: movedIn ? `Waiting for you${b.autoReleaseAt ? ` · by ${formatDateTime(b.autoReleaseAt)}` : ''}` : 'After you get the keys',
      state: movedIn ? 'current' : 'upcoming',
    });
    steps.push({ label: 'Landlord paid', detail: 'In the next daily payout after you confirm', state: 'upcoming' });
  }
  return steps;
}

function Timeline({ booking, movedIn }: { booking: Booking; movedIn: boolean }) {
  const steps = timelineSteps(booking, movedIn);
  return (
    <ol className="mt-4 flex flex-col">
      {steps.map((s, i) => (
        <li key={s.label} className="relative grid grid-cols-[28px_1fr] gap-3 pb-5 last:pb-0" aria-current={s.state === 'current' ? 'step' : undefined}>
          {i < steps.length - 1 && <span className="absolute top-6 bottom-0 left-[11px] w-0.5 bg-border" aria-hidden />}
          <span
            className={`relative flex h-6 w-6 items-center justify-center rounded-full ${
              s.state === 'done' ? 'bg-verified text-white' : s.state === 'current' ? 'border-2 border-primary bg-primary-soft' : 'border-2 border-border bg-surface'
            }`}
            aria-hidden
          >
            {s.state === 'done' && <CheckIcon className="h-3.5 w-3.5" />}
          </span>
          <div className="flex flex-col gap-0.5">
            <p className={`font-semibold ${s.state === 'current' ? 'text-primary' : s.state === 'upcoming' ? 'text-muted' : ''}`}>
              {s.label}
              <span className="sr-only">{s.state === 'done' ? ' (done)' : s.state === 'current' ? ' (now)' : ''}</span>
            </p>
            <p className="text-sm text-muted">{s.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
