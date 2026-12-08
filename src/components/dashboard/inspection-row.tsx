import Link from 'next/link';
import { Badge } from '@/components/ui';
import { dateChip, formatDateTime, INSPECTION_STATUS_UI } from '@/lib/format';
import type { Inspection } from '@/lib/types';
import { DateChip } from './date-chip';

/** A tenant's inspection: date chip, the home, the time and its status. Links to the home's page. */
export function InspectionRow({ inspection: i }: { inspection: Inspection }) {
  const s = INSPECTION_STATUS_UI[i.status];
  const past = i.status !== 'requested' && i.status !== 'confirmed';
  return (
    <div className="@container relative flex items-center gap-4 p-4 hover:bg-bg">
      <DateChip iso={i.slotAt} muted={past} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link href={`/tenant/homes/${i.listing.slug}`} className="line-clamp-2 font-semibold after:absolute after:inset-0">
          {i.listing.title}
        </Link>
        <p className="text-sm text-muted">
          <span className="sr-only">{formatDateTime(i.slotAt)} · </span>
          {dateChip(i.slotAt).time} · {[i.listing.area, i.listing.city].filter(Boolean).join(', ')}
        </p>
        <Badge tone={s.tone} className="mt-1 self-start @md:hidden">
          {s.label}
        </Badge>
      </div>
      <div className="hidden shrink-0 @md:block">
        <Badge tone={s.tone}>{s.label}</Badge>
      </div>
    </div>
  );
}
