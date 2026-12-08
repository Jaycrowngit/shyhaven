import type { Metadata } from 'next';
import { Suspense } from 'react';
import { InspectionItem } from '@/components/dashboard/landlord-bits';
import { PanelSkeleton } from '@/components/skeletons';
import { card } from '@/components/ui';
import { api, ifLive } from '@/lib/api';
import { requireLandlord } from '@/lib/dal';
import type { LandlordInspection } from '@/lib/types';

export const metadata: Metadata = { title: 'Inspections', robots: { index: false } };

export default function LandlordInspectionsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Inspections />
    </Suspense>
  );
}

async function Inspections() {
  const { token } = await requireLandlord('/landlord/inspections');
  const inspections = await ifLive(api.landlordInspections(token));
  const now = new Date();

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-extrabold text-heading sm:text-3xl">Inspections</h1>
        <p className="text-muted">Tenants who want to see your homes. Answer requests quickly: tenants book the homes they can visit.</p>
      </div>

      {inspections === null ? (
        <p className={`${card} p-5 text-sm text-muted`}>
          Inspection requests will appear here soon. Until then, we’ll contact you by SMS when a tenant asks to visit.
        </p>
      ) : (
        <Sections inspections={inspections} now={now} />
      )}
    </div>
  );
}

function Sections({ inspections, now }: { inspections: LandlordInspection[]; now: Date }) {
  const t = now.getTime();
  const future = (i: LandlordInspection) => Date.parse(i.slotAt) > t;
  const requests = inspections.filter((i) => i.status === 'requested' && future(i));
  const upcoming = inspections.filter((i) => i.status === 'confirmed' && future(i));
  const toMark = inspections.filter((i) => i.status === 'confirmed' && !future(i));
  const earlier = inspections
    .filter((i) => !requests.includes(i) && !upcoming.includes(i) && !toMark.includes(i))
    .sort((a, b) => b.slotAt.localeCompare(a.slotAt));

  if (inspections.length === 0) {
    return (
      <p className={`${card} p-5 text-sm text-muted`}>
        No inspection requests yet. When a tenant picks a time on one of your live listings, it appears here for you to confirm.
      </p>
    );
  }
  return (
    <>
      <Section id="requests" title={`Requests to answer (${requests.length})`} empty="You’ve answered every request." items={requests} now={now} />
      <Section id="upcoming" title="Confirmed visits" empty="No confirmed visits coming up." items={upcoming} now={now} />
      {toMark.length > 0 && <Section id="to-mark" title="Did the tenant come?" items={toMark} now={now} />}
      {earlier.length > 0 && <Section id="earlier" title="Earlier" items={earlier} now={now} />}
    </>
  );
}

function Section({ id, title, empty, items, now }: { id: string; title: string; empty?: string; items: LandlordInspection[]; now: Date }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-display text-lg font-bold text-heading">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className={`${card} p-5 text-sm text-muted`}>{empty}</p>
      ) : (
        <ul className={`${card} divide-y divide-border`}>
          {items.map((i) => (
            <li key={i.id}>
              <InspectionItem inspection={i} now={now} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
