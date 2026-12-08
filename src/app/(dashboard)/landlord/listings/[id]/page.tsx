import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { setListingPausedAction, submitListingAction } from '@/app/actions/landlord';
import { ActionButton } from '@/components/action-button';
import { PanelSkeleton } from '@/components/skeletons';
import { Alert, Badge, btn, card } from '@/components/ui';
import { api, isApiError } from '@/lib/api';
import { requireLandlord } from '@/lib/dal';
import { formatDate, formatDateTime, formatMoney, LISTING_STATUS_UI, LISTING_TYPE_LABEL, type Tone } from '@/lib/format';
import type { OwnListing } from '@/lib/types';

export const metadata: Metadata = { title: 'Your listing', robots: { index: false } };

const DOT: Record<Tone, string> = {
  neutral: 'bg-border',
  info: 'bg-primary',
  verified: 'bg-verified',
  warning: 'bg-accent',
  danger: 'bg-danger',
};

export default function OwnListingPage({ params, searchParams }: PageProps<'/landlord/listings/[id]'>) {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <View params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function View({ params, searchParams }: Pick<PageProps<'/landlord/listings/[id]'>, 'params' | 'searchParams'>) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { token } = await requireLandlord(`/landlord/listings/${id}`);
  let l: OwnListing;
  try {
    l = await api.myListing(token, id);
  } catch (e) {
    if (isApiError(e) && e.code === 'not_found') notFound();
    throw e;
  }
  const status = LISTING_STATUS_UI[l.status];
  const editable = ['draft', 'changes_requested', 'published', 'paused'].includes(l.status);
  const title = l.title || 'Untitled listing';
  const reviewedAt = [...l.history].reverse().find((h) => h.to === 'changes_requested' || h.to === 'rejected')?.at;
  const history = [...l.history].reverse();

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/landlord/listings" className="hover:text-primary">
          Your listings
        </Link>{' '}
        / <span className="text-text">{title}</span>
      </nav>
      {sp.submitted && l.status === 'submitted' && <Alert tone="verified">Submitted for review. We’ll let you know within 24 hours.</Alert>}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">{title}</h1>
            <Badge tone={status.tone} className="px-3 py-1 text-[13px]">
              {status.label}
            </Badge>
          </div>
          <p className="text-sm text-muted">
            {[l.address, `${l.area}, ${l.city}`].filter(Boolean).join(' · ')}
          </p>
          <p className="text-sm text-muted">{status.hint}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {l.status === 'published' && (
            <Link href={`/landlord/listings/${l.id}/preview`} className={btn.secondary}>
              Preview as tenant
            </Link>
          )}
          {editable && (
            <Link href={`/landlord/listings/${l.id}/edit`} className={l.status === 'changes_requested' || l.status === 'draft' ? btn.primary : btn.secondary}>
              Edit listing
            </Link>
          )}
        </div>
      </div>

      {l.reviewNote && (l.status === 'changes_requested' || l.status === 'rejected') && (
        <section aria-labelledby="review" className="flex flex-col gap-4 rounded-2xl border border-accent bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="review" className="font-display text-xl font-extrabold text-heading">
              {l.status === 'changes_requested' ? 'What to fix before it can go live' : 'Why this listing wasn’t approved'}
            </h2>
            {reviewedAt && <p className="text-sm text-muted">Reviewed {formatDateTime(reviewedAt)}</p>}
          </div>
          <p className="rounded-[10px] bg-bg p-4 text-[15px] leading-relaxed whitespace-pre-line">{l.reviewNote}</p>
          {l.status === 'changes_requested' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href={`/landlord/listings/${l.id}/edit`} className={btn.secondary}>
                Make the changes
              </Link>
              <ActionButton action={submitListingAction.bind(null, l.id)} className={btn.accent} pendingLabel="Submitting…">
                Resubmit for review
              </ActionButton>
            </div>
          )}
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="photos" className={`${card} flex flex-col gap-4 p-6`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="photos" className="font-display text-lg font-bold text-heading">
                Photos
              </h2>
              <p className="text-sm text-muted">{l.photos.length} uploaded</p>
            </div>
            {l.photos.length === 0 ? (
              <p className="text-sm text-muted">No photos yet.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {l.photos.map((p, i) => (
                  <li key={p.key} className="relative aspect-[4/3] overflow-hidden rounded-[10px] bg-border/40">
                    <Image src={p.url} alt={p.alt} fill sizes="(min-width: 640px) 220px, 45vw" className="object-cover" />
                    {i === 0 && <span className="absolute bottom-1.5 left-1.5 rounded bg-navy/85 px-1.5 py-0.5 text-[11px] font-semibold text-white">Cover</span>}
                  </li>
                ))}
              </ul>
            )}
            {editable && (
              <Link href={`/landlord/listings/${l.id}/edit`} className="self-start text-sm font-semibold text-primary hover:underline">
                Add or change photos
              </Link>
            )}
          </section>

          <section aria-labelledby="history" className={`${card} p-6`}>
            <h2 id="history" className="font-display text-lg font-bold text-heading">
              Listing history
            </h2>
            <ol className="mt-4 flex flex-col gap-3.5">
              {history.map((h, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[LISTING_STATUS_UI[h.to].tone]}`} aria-hidden />
                  <div>
                    <p className="font-semibold">{LISTING_STATUS_UI[h.to].label}</p>
                    <p className="text-muted">
                      {formatDateTime(h.at)}
                      {h.reason ? ` · ${h.reason}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="money" className={`${card} p-6`}>
            <h2 id="money" className="font-display text-lg font-bold text-heading">
              What you’ll receive
            </h2>
            <dl className="mt-4 flex flex-col gap-2.5 text-[15px] tabular-nums">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Rent per year</dt>
                <dd>{formatMoney(l.rent)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">SkyHaven commission</dt>
                <dd>− {formatMoney(l.payoutPreview.commission)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Caution deposit (passed to you)</dt>
                <dd>{formatMoney(l.fees.cautionDeposit)}</dd>
              </div>
              <div className="mt-1 flex justify-between gap-4 border-t border-border pt-3">
                <dt className="font-semibold">You receive</dt>
                <dd className="font-display text-lg font-extrabold text-heading">{formatMoney(l.payoutPreview.landlordPayout + l.fees.cautionDeposit)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Paid to your bank after the tenant confirms move-in. Based on today’s fee; the fee is fixed for each booking when the tenant books.
            </p>
          </section>

          <section aria-labelledby="details" className={`${card} flex flex-col gap-4 p-6`}>
            <h2 id="details" className="font-display text-lg font-bold text-heading">
              Details
            </h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Detail label="Type" value={LISTING_TYPE_LABEL[l.type]} />
              <Detail label="Rooms" value={`${l.bedrooms} ${l.bedrooms === 1 ? 'bed' : 'beds'} · ${l.bathrooms} ${l.bathrooms === 1 ? 'bath' : 'baths'}`} />
              <Detail label="Service charge" value={`${formatMoney(l.fees.serviceCharge)} / year`} />
              <Detail label="Legal fee" value={formatMoney(l.fees.legalFee)} />
              {l.availableFrom && <Detail label="Available from" value={formatDate(l.availableFrom)} />}
              <Detail label="Furnished" value={l.furnished ? 'Yes' : 'No'} />
            </dl>
            {editable && (
              <Link href={`/landlord/listings/${l.id}/edit`} className="self-start text-sm font-semibold text-primary hover:underline">
                Edit details
              </Link>
            )}
          </section>

          {(l.status === 'draft' || l.status === 'published' || l.status === 'paused') && (
            <section aria-labelledby="actions" className={`${card} flex flex-col gap-3 p-6`}>
              <h2 id="actions" className="font-display text-lg font-bold text-heading">
                {l.status === 'draft' ? 'Ready to go live?' : 'Visibility'}
              </h2>
              {l.status === 'draft' && (
                <ActionButton action={submitListingAction.bind(null, l.id)} className={`${btn.accent} w-full`} pendingLabel="Submitting…">
                  Submit for review
                </ActionButton>
              )}
              {l.status === 'published' && (
                <ActionButton action={setListingPausedAction.bind(null, l.id, true)} className={`${btn.secondary} w-full`} pendingLabel="Pausing…">
                  Pause listing
                </ActionButton>
              )}
              {l.status === 'paused' && (
                <ActionButton action={setListingPausedAction.bind(null, l.id, false)} className={`${btn.primary} w-full`} pendingLabel="Resuming…">
                  Resume listing
                </ActionButton>
              )}
            </section>
          )}

          {l.status !== 'published' && l.status !== 'reserved' && l.status !== 'rented' && (
            <section className="flex flex-col gap-1.5 rounded-2xl border border-dashed border-border p-5">
              <p className="font-semibold">Inspections</p>
              <p className="text-sm text-muted">Tenants can request visits once the listing is live.</p>
            </section>
          )}

          <p className="text-xs text-muted">Updated {formatDateTime(l.updatedAt)}</p>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
