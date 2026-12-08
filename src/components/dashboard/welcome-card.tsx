import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatLongDay, formatMonthYear, greeting } from '@/lib/format';
import { PORTAL_HOME, PORTAL_LABEL, type Portal } from '@/lib/portal';
import type { User } from '@/lib/types';
import { Avatar } from '../avatar';

/**
 * The navy card at the top of each dashboard, matching the profile page's header: photo (linking to the profile),
 * the greeting, account type and the page's main action.
 */
export function WelcomeCard({ portal, user, now, action }: { portal: Portal; user: User; now: Date; action: ReactNode }) {
  const label = user.name ?? user.phone ?? user.email ?? 'Your account';
  const firstName = user.name?.split(' ')[0];
  return (
    <header className="logo-reversed relative flex flex-col gap-5 overflow-hidden rounded-[18px] bg-navy px-5 py-6 text-white sm:flex-row sm:items-center sm:gap-7 sm:px-8 sm:py-7">
      {/* A low sun in the corner, echoing the landing page. */}
      <span className="pointer-events-none absolute -right-20 -bottom-32 hidden h-72 w-72 rounded-full border border-accent/25 sm:block" aria-hidden />
      <span className="pointer-events-none absolute -right-6 -bottom-20 hidden h-44 w-44 rounded-full border-2 border-accent/50 sm:block" aria-hidden />

      <div className="relative flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
        <Link
          href={`${PORTAL_HOME[portal]}/profile`}
          aria-label="Your profile"
          className="shrink-0 rounded-full ring-4 ring-white/10 transition-shadow hover:ring-accent/60 focus-visible:ring-accent"
        >
          <Avatar label={label} photoUrl={user.photoUrl} size={64} />
        </Link>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-sm text-white/70">{formatLongDay(now)}</p>
          <h1 className="font-display text-xl leading-tight font-extrabold sm:text-3xl">{firstName ? `${greeting(now)}, ${firstName}` : 'Welcome back'}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-white/70">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">{PORTAL_LABEL[portal]}</span>
            {user.createdAt && <span>Member since {formatMonthYear(user.createdAt)}</span>}
          </div>
        </div>
      </div>

      <div className="relative shrink-0 [&>a]:w-full sm:[&>a]:w-auto">{action}</div>
    </header>
  );
}
