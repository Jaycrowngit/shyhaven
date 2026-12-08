import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { InspectionRow } from '@/components/dashboard/inspection-row';
import { PanelSkeleton } from '@/components/skeletons';
import { btn, card, EmptyState } from '@/components/ui';
import { api } from '@/lib/api';
import { requireTenant } from '@/lib/dal';
import { upcomingInspections } from '@/lib/tenant';

export const metadata: Metadata = { title: 'Inspections', robots: { index: false } };

export default function TenantInspectionsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Inspections />
    </Suspense>
  );
}

async function Inspections() {
  const { token } = await requireTenant('/tenant/inspections');
  const inspections = await api.myInspections(token);
  const now = new Date();
  const upcoming = upcomingInspections(inspections, now);
  const upcomingIds = new Set(upcoming.map((i) => i.id));
  const earlier = inspections.filter((i) => !upcomingIds.has(i.id)).sort((a, b) => b.slotAt.localeCompare(a.slotAt));

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">Inspections</h1>
          <p className="text-muted">Visits you’ve booked to see homes before renting.</p>
        </div>
        <Link href="/tenant/homes" className={btn.accent}>
          Find a home to inspect
        </Link>
      </div>

      {inspections.length === 0 ? (
        <EmptyState title="No inspections yet" action={<Link href="/tenant/homes" className={btn.primary}>Browse verified homes</Link>}>
          Pick a time on any home’s page. The landlord confirms, and you’ll get a reminder before the visit.
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="upcoming" className="flex flex-col gap-3">
            <h2 id="upcoming" className="font-display text-lg font-bold text-heading">
              Coming up
            </h2>
            {upcoming.length === 0 ? (
              <p className={`${card} p-5 text-sm text-muted`}>Nothing booked right now.</p>
            ) : (
              <ul className={`${card} divide-y divide-border`}>
                {upcoming.map((i) => (
                  <li key={i.id}>
                    <InspectionRow inspection={i} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {earlier.length > 0 && (
            <section aria-labelledby="earlier" className="flex flex-col gap-3">
              <h2 id="earlier" className="font-display text-lg font-bold text-heading">
                Earlier
              </h2>
              <ul className={`${card} divide-y divide-border`}>
                {earlier.map((i) => (
                  <li key={i.id}>
                    <InspectionRow inspection={i} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <section aria-labelledby="tips" className="flex flex-col gap-2 rounded-2xl border border-dashed border-border p-5">
        <h2 id="tips" className="font-semibold">
          Before you go
        </h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
          <li>Wait for the landlord to confirm before you travel.</li>
          <li>Check that the home matches the photos, and ask about power, water and the service charge.</li>
          <li>Never pay anyone at the inspection. Pay only through SkyHaven, so your money is protected.</li>
        </ul>
      </section>
    </div>
  );
}
