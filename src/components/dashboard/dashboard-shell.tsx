import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { signOutAction } from '@/app/actions/auth';
import { getCurrentUser } from '@/lib/dal';
import { PORTAL_HOME, PORTAL_LABEL, type Portal } from '@/lib/portal';
import { Logo } from '../logo';
import { Alert, GridIcon, HeartIcon, LogOutIcon, PlusIcon, SearchIcon, SettingsIcon, Skeleton } from '../ui';
import { DashboardNav, type DashboardNavItem } from './dashboard-nav';

const NAV: Record<Portal, DashboardNavItem[]> = {
  tenant: [
    { href: '/tenant', label: 'My rentals', icon: <GridIcon />, owns: ['/tenant/bookings'] },
    { href: '/tenant/saved', label: 'Saved homes', icon: <HeartIcon /> },
    { href: '/tenant/homes', label: 'Find a home', icon: <SearchIcon /> },
  ],
  landlord: [
    { href: '/landlord', label: 'Overview', icon: <GridIcon />, owns: ['/landlord/listings'] },
    { href: '/landlord/listings/new', label: 'New listing', icon: <PlusIcon /> },
    { href: '/landlord/onboarding', label: 'Account setup', icon: <SettingsIcon /> },
  ],
};

/**
 * The signed-in app, separate from the marketing site: sidebar on large screens, top bar and tabs on phones.
 * Nothing here links out to the marketing pages; tenants search and book homes at /tenant/homes.
 * It only lays things out. Access is checked by each page and action (`requireTenant` / `requireLandlord` in
 * lib/dal.ts), because layouts don't re-run on every navigation.
 */
export function DashboardShell({ portal, children }: { portal: Portal; children: ReactNode }) {
  const label = `${PORTAL_LABEL[portal]} dashboard`;
  return (
    <div className="flex min-h-dvh flex-1 bg-bg">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-border bg-surface px-4 py-6 lg:flex">
        <Brand portal={portal} />
        <DashboardNav items={NAV[portal]} layout="sidebar" label={label} />
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
          <Suspense fallback={<Skeleton className="h-12 w-full" />}>
            <Account />
          </Suspense>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur lg:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <Brand portal={portal} />
            <form action={signOutAction}>
              <button type="submit" className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium text-muted hover:bg-bg hover:text-text">
                <LogOutIcon className="h-4 w-4" /> Sign out
              </button>
            </form>
          </div>
          <DashboardNav items={NAV[portal]} layout="tabs" label={label} />
        </header>

        <main id="main" className="flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

function Brand({ portal }: { portal: Portal }) {
  return (
    <div className="flex items-center gap-2.5 px-1">
      <Link href={PORTAL_HOME[portal]} aria-label={`${PORTAL_LABEL[portal]} dashboard home`}>
        <Logo className="h-7 w-auto" />
      </Link>
      <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">{PORTAL_LABEL[portal]}</span>
    </div>
  );
}

/** Who is signed in, and sign out. Reads the session, so it streams in behind its own boundary. */
async function Account() {
  const user = await getCurrentUser();
  if (!user) return null;
  const name = user.name ?? user.phone ?? user.email ?? 'Your account';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary" aria-hidden>
        {initials}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
      <form action={signOutAction}>
        <button type="submit" aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-muted hover:bg-bg hover:text-text">
          <LogOutIcon className="h-[18px] w-[18px]" />
        </button>
      </form>
    </div>
  );
}

/** Shown once after a password reset, on whichever dashboard the account belongs to. */
export async function PasswordResetNotice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await searchParams).password !== 'reset') return null;
  return <Alert tone="verified">Your password has been changed, and you’ve been signed out everywhere else.</Alert>;
}
