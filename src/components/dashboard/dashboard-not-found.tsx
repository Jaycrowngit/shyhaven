import Link from 'next/link';
import { LogoMark } from '@/components/logo';
import { btn } from '@/components/ui';
import { PORTAL_HOME, type Portal } from '@/lib/portal';

/** "Not found" inside a dashboard, so a dead link never drops someone onto the marketing site. */
export function DashboardNotFound({ portal }: { portal: Portal }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <LogoMark className="h-12 w-12" />
      <h1 className="font-display text-2xl font-extrabold text-heading">We couldn’t find that page</h1>
      <p className="max-w-md text-muted">
        {portal === 'tenant'
          ? 'The home may have been rented or removed, or the link may be wrong.'
          : 'The listing may have been removed, or the link may be wrong.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={PORTAL_HOME[portal]} className={btn.primary}>
          Back to your dashboard
        </Link>
        {portal === 'tenant' && (
          <Link href="/tenant/homes" className={btn.secondary}>
            Find a home
          </Link>
        )}
      </div>
    </div>
  );
}
