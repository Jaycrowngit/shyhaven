import { cancelMaintenanceAction } from '@/app/actions/tenant';
import { formatDate, formatDateTime, MAINTENANCE_CATEGORY_LABEL, MAINTENANCE_STATUS_UI, MAINTENANCE_URGENCY_UI } from '@/lib/format';
import type { MaintenanceRequest } from '@/lib/types';
import { ActionButton } from '../action-button';
import { Badge, btn, CalendarIcon, WrenchIcon } from '../ui';

/** One repair request: what, how urgent, where it's up to, the booked visit and the team's note. */
export function MaintenanceItem({ request: r, compact = false }: { request: MaintenanceRequest; compact?: boolean }) {
  const status = MAINTENANCE_STATUS_UI[r.status];
  const urgency = MAINTENANCE_URGENCY_UI[r.urgency];
  const open = r.status === 'received' || r.status === 'scheduled';
  return (
    <article className={`flex gap-3.5 p-4 ${open ? '' : 'opacity-75'}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${open ? 'bg-primary-soft text-primary' : 'bg-bg text-muted'}`}>
        <WrenchIcon className="h-5 w-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-semibold text-heading">{MAINTENANCE_CATEGORY_LABEL[r.category]}</h3>
          <Badge tone={status.tone}>{status.label}</Badge>
          {open && r.urgency !== 'routine' && <Badge tone={urgency.tone}>{urgency.label}</Badge>}
        </div>
        <p className={`text-sm text-muted ${compact ? 'line-clamp-1' : 'line-clamp-3'}`}>{r.details}</p>
        {r.status === 'scheduled' && r.visitAt && (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-verified">
            <CalendarIcon className="h-4 w-4" /> Visit {formatDateTime(r.visitAt)}
          </p>
        )}
        {!compact && r.note && <p className="rounded-lg bg-bg px-3 py-2 text-sm">{r.note}</p>}
        <p className="text-xs text-muted">
          Sent {formatDate(r.createdAt)}
          {r.resolvedAt && <> · Fixed {formatDate(r.resolvedAt)}</>}
          {!compact && ` · ${r.listing.title}`}
        </p>
        {!compact && open && (
          <div className="pt-1">
            <ActionButton action={cancelMaintenanceAction.bind(null, r.id)} className={`${btn.secondary} ${btn.small} self-start`} pendingLabel="Cancelling…">
              Cancel request
            </ActionButton>
          </div>
        )}
      </div>
    </article>
  );
}
