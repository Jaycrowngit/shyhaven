import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PasswordResetNotice } from '@/components/dashboard/dashboard-shell';
import { InspectionItem, ListingRow } from '@/components/dashboard/landlord-bits';
import { Panel, PanelEmpty, StatCard } from '@/components/dashboard/panel';
import { WelcomeCard } from '@/components/dashboard/welcome-card';
import { PanelSkeleton } from '@/components/skeletons';
import { Badge, btn, card, CheckIcon, HomeIcon, PlusIcon, ShieldIcon, WalletIcon } from '@/components/ui';
import { api, ifLive } from '@/lib/api';
import { requireLandlord } from '@/lib/dal';
import { BOOKING_STATUS_UI, formatDate, formatMoney } from '@/lib/format';
import { isSetupComplete, setupSteps } from '@/lib/landlord';
import type { LandlordInspection, LandlordMoney, OwnListing } from '@/lib/types';

export const metadata: Metadata = { title: 'Landlord dashboard', robots: { index: false } };

/** Listings that need the landlord come first in the preview, then live and reserved ones. */
const LISTING_ORDER: Record<OwnListing['status'], number> = {
  changes_requested: 0,
  draft: 1,
  reserved: 2,
  published: 3,
  submitted: 4,
  in_review: 4,
  paused: 5,
  rented: 6,
  rejected: 7,
  archived: 8,
};

export default function LandlordDashboard({ searchParams }: PageProps<'/landlord'>) {
  return (
    <>
      <Suspense>
        <PasswordResetNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<PanelSkeleton rows={4} />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const { user, token } = await requireLandlord('/landlord');
  const [profile, listings, money, inspections] = await Promise.all([
    api.landlordProfile(token),
    api.myListings(token),
    api.landlordMoney(token),
    ifLive(api.landlordInspections(token)),
  ]);
  const now = new Date();
  const steps = setupSteps(profile);
  const ready = isSetupComplete(profile);
  const doneCount = steps.filter((s) => s.done).length;
  const heldCount = money.recent.filter((r) => r.status === 'paid_held' || r.status === 'disputed').length;
  const requests = (inspections ?? []).filter((i) => i.status === 'requested' && Date.parse(i.slotAt) > now.getTime());
  const live = listings.filter((l) => l.status === 'published').length;
  const rented = listings.filter((l) => l.status === 'rented').length;
  const preview = [...listings].sort((a, b) => LISTING_ORDER[a.status] - LISTING_ORDER[b.status]).slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <WelcomeCard
        portal="landlord"
        user={user}
        now={now}
        action={
          <Link href="/landlord/listings/new" className={btn.accent}>
            <PlusIcon className="h-[18px] w-[18px]" /> Add a listing
          </Link>
        }
      />

      {!ready && (
        <section aria-labelledby="setup" className={`${card} flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:gap-6`}>
          <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-[color-mix(in_srgb,var(--sh-accent)_70%,var(--sh-text))] sm:flex">
            <ShieldIcon className="h-6 w-6" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="setup" className="font-display font-bold text-heading">
                Finish your account setup
              </h2>
              <span className="text-sm font-semibold text-muted tabular-nums">
                {doneCount} of {steps.length}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5" aria-hidden>
              {steps.map((s) => (
                <span key={s.key} className={`h-1.5 rounded-full ${s.done ? 'bg-verified' : 'bg-border'}`} />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {steps.map((s) => (
                <li key={s.key} className={`flex items-center gap-1.5 ${s.done ? 'text-muted line-through' : 'font-medium'}`}>
                  {s.done && <CheckIcon className="h-3.5 w-3.5 text-verified" />}
                  {s.short}
                  <span className="sr-only">{s.done ? ' (done)' : ' (to do)'}</span>
                </li>
              ))}
            </ul>
          </div>
          <Link href="/landlord/onboarding" className={`${btn.primary} shrink-0`}>
            Continue
          </Link>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<ShieldIcon />} label="Held for you" value={formatMoney(money.held, money.currency)} hint={heldCount ? `${heldCount} awaiting move-in` : undefined} href="/landlord/payouts" />
        <StatCard icon={<WalletIcon />} tone="accent" label="Next payout" value={formatMoney(money.payable, money.currency)} href="/landlord/payouts" />
        <StatCard
          icon={<CheckIcon />}
          tone="verified"
          label="Paid to you"
          value={formatMoney(money.paidOut, money.currency)}
          hint={profile.payoutAccount ? `${profile.payoutAccount.bankName} ••${profile.payoutAccount.accountLast4}` : 'No bank account yet'}
          href="/landlord/payouts"
        />
        <StatCard icon={<HomeIcon />} tone="navy" label="Live listings" value={String(live)} hint={rented ? `${rented} rented · ${listings.length} in total` : `${listings.length} in total`} href="/landlord/listings" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Panel title="Your listings" href={listings.length ? '/landlord/listings' : undefined} linkLabel={`View all ${listings.length}`}>
            {listings.length === 0 ? (
              <PanelEmpty
                icon={<HomeIcon />}
                action={
                  <Link href="/landlord/listings/new" className={`${btn.primary} ${btn.small}`}>
                    Add your first listing
                  </Link>
                }
              >
                No listings yet.
              </PanelEmpty>
            ) : (
              <ul className="divide-y divide-border">
                {preview.map((l) => (
                  <li key={l.id}>
                    <ListingRow listing={l} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {money.recent.length > 0 && (
            <Panel title="Recent payments" href="/landlord/payouts">
              <div className="@container">
                <ul className="divide-y divide-border @lg:hidden">
                  {money.recent.slice(0, 5).map((r) => (
                    <li key={r.bookingId} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="truncate text-sm font-medium">{r.listingTitle}</p>
                        <Badge tone={BOOKING_STATUS_UI[r.status].tone} className="self-start">
                          {BOOKING_STATUS_UI[r.status].label}
                        </Badge>
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(r.landlordPayout, money.currency)}</p>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto @lg:block">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">Recent rent payments</caption>
                    <thead className="bg-bg text-xs tracking-wide text-muted uppercase">
                      <tr>
                        <th className="px-5 py-2.5 font-semibold">Home</th>
                        <th className="px-5 py-2.5 font-semibold">Tenant</th>
                        <th className="hidden px-5 py-2.5 font-semibold @2xl:table-cell">Move-in</th>
                        <th className="px-5 py-2.5 font-semibold">Status</th>
                        <th className="px-5 py-2.5 text-right font-semibold">You get</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {money.recent.slice(0, 5).map((r) => (
                        <tr key={r.bookingId}>
                          <td className="max-w-[220px] truncate px-5 py-3 font-medium">{r.listingTitle}</td>
                          <td className="px-5 py-3">{r.tenantFirstName}</td>
                          <td className="hidden px-5 py-3 whitespace-nowrap @2xl:table-cell">{formatDate(r.moveInDate)}</td>
                          <td className="px-5 py-3">
                            <Badge tone={BOOKING_STATUS_UI[r.status].tone}>{BOOKING_STATUS_UI[r.status].label}</Badge>
                          </td>
                          <td className="px-5 py-3 text-right font-semibold whitespace-nowrap">{formatMoney(r.landlordPayout, money.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Panel>
          )}
        </div>

        <Panel title="Needs your attention">
          <Attention listings={listings} money={money} requests={requests} now={now} />
        </Panel>
      </div>
    </div>
  );
}

interface AttentionItem {
  key: string;
  title: string;
  body: string;
  tone: 'warning' | 'info' | 'danger' | 'neutral';
  tag: string;
  href?: string;
  cta?: string;
}

/** What the landlord should deal with, most urgent first: inspection requests, then problems, fixes, drafts and move-ins. */
function Attention({ listings, money, requests, now }: { listings: OwnListing[]; money: LandlordMoney; requests: LandlordInspection[]; now: Date }) {
  const items: AttentionItem[] = [
    ...money.recent
      .filter((r) => r.status === 'disputed')
      .map((r) => ({
        key: `dispute-${r.bookingId}`,
        title: `Problem reported · ${r.listingTitle}`,
        body: 'Rent stays held while we review it.',
        tone: 'danger' as const,
        tag: 'Under review',
      })),
    ...listings
      .filter((l) => l.status === 'changes_requested')
      .map((l) => ({
        key: `changes-${l.id}`,
        title: `Changes needed · ${l.title || 'Untitled listing'}`,
        body: l.reviewNote ?? 'Our reviewer asked for changes.',
        tone: 'warning' as const,
        tag: 'Changes needed',
        href: `/landlord/listings/${l.id}`,
        cta: 'Fix it',
      })),
    ...listings
      .filter((l) => l.status === 'draft')
      .map((l) => ({
        key: `draft-${l.id}`,
        title: `Finish your draft · ${l.title || 'Untitled listing'}`,
        body: 'Submit it for review when ready.',
        tone: 'neutral' as const,
        tag: 'Draft',
        href: `/landlord/listings/${l.id}`,
        cta: 'Continue',
      })),
    ...money.recent
      .filter((r) => r.status === 'paid_held')
      .map((r) => ({
        key: `movein-${r.bookingId}`,
        title: `${r.tenantFirstName} moves in ${formatDate(r.moveInDate)}`,
        body: r.listingTitle,
        tone: 'info' as const,
        tag: 'Paid · held',
      })),
  ];
  const shownRequests = requests.slice(0, 3);

  if (items.length === 0 && requests.length === 0) {
    return <PanelEmpty icon={<CheckIcon />}>You’re all caught up.</PanelEmpty>;
  }
  return (
    <ul className="divide-y divide-border">
      {shownRequests.map((i) => (
        <li key={`inspection-${i.id}`}>
          <InspectionItem inspection={i} now={now} compact />
        </li>
      ))}
      {requests.length > shownRequests.length && (
        <li className="flex items-center justify-between gap-3 p-4">
          <p className="font-semibold">
            {requests.length - shownRequests.length} more inspection {requests.length - shownRequests.length === 1 ? 'request' : 'requests'}
          </p>
          <Link href="/landlord/inspections" className="text-sm font-semibold text-primary hover:underline">
            View
          </Link>
        </li>
      )}
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 font-semibold">{item.title}</p>
            <Badge tone={item.tone} className="shrink-0">
              {item.tag}
            </Badge>
          </div>
          <p className="line-clamp-2 text-sm text-muted">{item.body}</p>
          {item.href && (
            <Link href={item.href} className="self-start text-sm font-semibold text-primary hover:underline">
              {item.cta}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
