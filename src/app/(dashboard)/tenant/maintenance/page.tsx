import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { HelpCard } from '@/components/dashboard/help-card';
import { MaintenanceForm } from '@/components/dashboard/maintenance-form';
import { MaintenanceItem } from '@/components/dashboard/maintenance';
import { Panel, PanelEmpty } from '@/components/dashboard/panel';
import { PanelSkeleton } from '@/components/skeletons';
import { Alert, btn, EmptyState, WrenchIcon } from '@/components/ui';
import { api, ifLive } from '@/lib/api';
import { requireTenant } from '@/lib/dal';
import { securedHomes } from '@/lib/tenant';

export const metadata: Metadata = { title: 'Maintenance', robots: { index: false } };

export default function TenantMaintenancePage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Maintenance />
    </Suspense>
  );
}

async function Maintenance() {
  const { token } = await requireTenant('/tenant/maintenance');
  const [bookings, requests] = await Promise.all([api.myBookings(token), ifLive(api.myMaintenance(token))]);
  const homes = securedHomes(bookings, new Date());
  const open = (requests ?? []).filter((r) => r.status === 'received' || r.status === 'scheduled');
  const closed = (requests ?? []).filter((r) => r.status === 'resolved' || r.status === 'cancelled');

  if (homes.length === 0 && open.length + closed.length === 0) {
    return (
      <div className="flex flex-col gap-7">
        <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">Maintenance</h1>
        <EmptyState title="Maintenance opens once you’ve paid for a home" action={<Link href="/tenant/homes" className={btn.primary}>Find a home</Link>}>
          After you rent a home through SkyHaven, report anything that needs fixing here and our team arranges the repair.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">Maintenance</h1>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {homes.length > 0 && (
            <Panel title="Report a problem">
              <div id="new" className="scroll-mt-24 p-5">
                {requests === null ? (
                  <Alert tone="info">Maintenance requests are opening soon. Until then, contact the SkyHaven team directly.</Alert>
                ) : (
                  <MaintenanceForm homes={homes.map((b) => ({ bookingId: b.id, title: b.listing.title }))} />
                )}
              </div>
            </Panel>
          )}

          <Panel title="Open requests">
            {open.length === 0 ? (
              <PanelEmpty icon={<WrenchIcon />}>Nothing waiting for a repair.</PanelEmpty>
            ) : (
              <ul className="divide-y divide-border">
                {open.map((r) => (
                  <li key={r.id}>
                    <MaintenanceItem request={r} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {closed.length > 0 && (
            <Panel title="Earlier requests">
              <ul className="divide-y divide-border">
                {closed.map((r) => (
                  <li key={r.id}>
                    <MaintenanceItem request={r} />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <HelpCard />
      </div>
    </div>
  );
}
