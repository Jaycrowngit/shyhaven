import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { MoneyTile } from '@/components/dashboard/landlord-bits';
import { PanelSkeleton } from '@/components/skeletons';
import { Badge, btn, card } from '@/components/ui';
import { api, ifLive } from '@/lib/api';
import { requireLandlord } from '@/lib/dal';
import { BOOKING_STATUS_UI, formatDate, formatDateTime, formatMoney, type Tone } from '@/lib/format';
import type { Payout } from '@/lib/types';

export const metadata: Metadata = { title: 'Rent and payouts', robots: { index: false } };

const PAYOUT_STATUS: Record<Payout['status'], { label: string; tone: Tone }> = {
  processing: { label: 'On its way', tone: 'info' },
  paid: { label: 'Paid', tone: 'verified' },
  failed: { label: 'Failed, retrying', tone: 'danger' },
};

export default function PayoutsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Payouts />
    </Suspense>
  );
}

async function Payouts() {
  const { token } = await requireLandlord('/landlord/payouts');
  const [profile, money, payouts] = await Promise.all([api.landlordProfile(token), api.landlordMoney(token), ifLive(api.landlordPayouts(token))]);
  const account = profile.payoutAccount;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">Rent and payouts</h1>
        <p className="text-muted">Tenants pay SkyHaven. We hold the rent until they move in, then pay you in daily batches.</p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        <MoneyTile dot="bg-primary" label="Held until tenants move in" value={formatMoney(money.held, money.currency)}>
          Released after the tenant confirms move-in
        </MoneyTile>
        <MoneyTile dot="bg-accent" label="Released, in the next payout" value={formatMoney(money.payable, money.currency)}>
          Sent in the next daily batch
        </MoneyTile>
        <MoneyTile dot="bg-verified" label="Paid to your bank" value={formatMoney(money.paidOut, money.currency)}>
          All payouts so far
        </MoneyTile>
      </dl>

      <section aria-labelledby="account" className={`${card} flex flex-wrap items-center justify-between gap-4 p-5`}>
        <div className="flex flex-col gap-1">
          <h2 id="account" className="font-semibold">
            Payout account
          </h2>
          {account ? (
            <p className="text-sm text-muted">
              {account.accountName} · {account.bankName} ••{account.accountLast4}
              {account.verifiedAt && <> · verified {formatDate(account.verifiedAt)}</>}
            </p>
          ) : (
            <p className="text-sm text-muted">Add the bank account where you want your rent paid.</p>
          )}
        </div>
        <Link href="/landlord/onboarding" className={account ? btn.secondary : btn.primary}>
          {account ? 'Change account' : 'Add bank account'}
        </Link>
        {account && <p className="w-full text-xs text-muted">For your safety, payouts pause for 48 hours after you change your bank account.</p>}
      </section>

      <section aria-labelledby="history" className="flex flex-col gap-3">
        <h2 id="history" className="font-display text-lg font-bold text-heading">
          Payout history
        </h2>
        {payouts === null ? (
          <p className={`${card} p-5 text-sm text-muted`}>Your payout history will appear here soon.</p>
        ) : payouts.length === 0 ? (
          <p className={`${card} p-5 text-sm text-muted`}>No payouts yet. Your first one is sent the day after a tenant confirms move-in.</p>
        ) : (
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full min-w-[620px] text-left text-sm">
              <caption className="sr-only">Payouts to your bank</caption>
              <thead className="border-b border-border text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Sent</th>
                  <th className="px-4 py-3 font-medium">For</th>
                  <th className="px-4 py-3 font-medium">To</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">{formatDateTime(p.paidAt ?? p.createdAt)}</td>
                    <td className="px-4 py-3">
                      {p.items.map((item) => `${item.listingTitle} (${item.tenantFirstName})`).join(', ')}
                    </td>
                    <td className="px-4 py-3">
                      {p.bankName} ••{p.accountLast4}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={PAYOUT_STATUS[p.status].tone}>{PAYOUT_STATUS[p.status].label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatMoney(p.amount, p.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="rent" className="flex flex-col gap-3">
        <h2 id="rent" className="font-display text-lg font-bold text-heading">
          Rent from tenants
        </h2>
        {money.recent.length === 0 ? (
          <p className={`${card} p-5 text-sm text-muted`}>No rent paid yet. When a tenant pays for one of your homes, it shows here.</p>
        ) : (
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full min-w-[600px] text-left text-sm">
              <caption className="sr-only">Rent paid by tenants</caption>
              <thead className="border-b border-border text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Home</th>
                  <th className="px-4 py-3 font-medium">Tenant</th>
                  <th className="px-4 py-3 font-medium">Move-in</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">You receive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {money.recent.map((r) => (
                  <tr key={r.bookingId}>
                    <td className="px-4 py-3">{r.listingTitle}</td>
                    <td className="px-4 py-3">{r.tenantFirstName}</td>
                    <td className="px-4 py-3">{formatDate(r.moveInDate)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={BOOKING_STATUS_UI[r.status].tone}>{BOOKING_STATUS_UI[r.status].label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatMoney(r.landlordPayout, money.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-sm text-muted">You receive the rent minus SkyHaven’s service commission, plus any caution deposit.</p>
      </section>
    </div>
  );
}
