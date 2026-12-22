import Form from 'next/form';
import Link from 'next/link';
import { cache, Suspense, type ReactNode } from 'react';
import { signOutAction } from '@/app/actions/auth';
import { api } from '@/lib/api';
import { getCurrentUser } from '@/lib/dal';
import { getAccessToken } from '@/lib/session';
import { currentHome } from '@/lib/tenant';
import { formatPhoneForDisplay } from '@/lib/format';
import { PORTAL_HOME, PORTAL_LABEL, type Portal } from '@/lib/portal';
import { Logo, LogoMark } from '../logo';
import { Avatar } from '../avatar';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/config';
import {
  Alert,
  btn,
  CalendarIcon,
  GridIcon,
  HeartIcon,
  HelpIcon,
  HomeIcon,
  KeyIcon,
  LockIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  ShieldIcon,
  Skeleton,
  UserIcon,
  WalletIcon,
  WrenchIcon,
} from '../ui';
import { DashboardNav, type DashboardNavItem } from './dashboard-nav';
import { MobileMenu } from './mobile-menu';
import { ProfileMenu, type ProfileMenuItem } from './profile-menu';
import { SIDEBAR_ID, SIDEBAR_RESTORE_SCRIPT } from './sidebar-state';
import { SidebarToggle } from './sidebar-toggle';

const NAV: Record<Portal, DashboardNavItem[]> = {
  tenant: [
    { href: '/tenant', label: 'Dashboard', icon: <GridIcon /> },
    { href: '/tenant/homes', label: 'Find a home', icon: <SearchIcon /> },
    { href: '/tenant/inspections', label: 'Inspections', icon: <CalendarIcon /> },
    { href: '/tenant/bookings', label: 'My rentals', icon: <KeyIcon /> },
    { href: '/tenant/saved', label: 'Saved homes', icon: <HeartIcon /> },
    { href: '/tenant/maintenance', label: 'Maintenance', icon: <WrenchIcon /> },
    { href: '/tenant/profile', label: 'Profile', icon: <UserIcon /> },
  ],
  landlord: [
    { href: '/landlord', label: 'Dashboard', icon: <GridIcon /> },
    { href: '/landlord/listings', label: 'Listings', icon: <HomeIcon /> },
    { href: '/landlord/inspections', label: 'Inspections', icon: <CalendarIcon /> },
    { href: '/landlord/payouts', label: 'Rent and payouts', icon: <WalletIcon /> },
    { href: '/landlord/onboarding', label: 'Account setup', icon: <SettingsIcon /> },
    { href: '/landlord/profile', label: 'Profile', icon: <UserIcon /> },
  ],
};

/**
 * Whether the signed-in tenant has secured a home (paid the rent). From then on saved homes leave the menus and
 * maintenance takes their place. Asked once per request; any failure just keeps the house-hunting menus.
 */
const tenantHasHome = cache(async (): Promise<boolean> => {
  const token = await getAccessToken();
  if (!token) return false;
  try {
    return currentHome(await api.myBookings(token), new Date()) !== null;
  } catch {
    return false;
  }
});

const navFor = (portal: Portal, hasHome: boolean) => (portal === 'tenant' && hasHome ? NAV.tenant.filter((i) => i.href !== '/tenant/saved') : NAV[portal]);

/** The dashboard links for this account. Streams in; until then the full list shows. */
async function PortalNav({ portal, label }: { portal: Portal; label: string }) {
  return <DashboardNav items={navFor(portal, portal === 'tenant' && (await tenantHasHome()))} label={label} />;
}

function Nav({ portal, label }: { portal: Portal; label: string }) {
  return (
    <Suspense fallback={<DashboardNav items={NAV[portal]} label={label} />}>
      <PortalNav portal={portal} label={label} />
    </Suspense>
  );
}

/** The account menu's links, besides "View profile" and "Sign out". */
function profileMenuItems(portal: Portal, hasHome: boolean): ProfileMenuItem[] {
  const profile = `${PORTAL_HOME[portal]}/profile`;
  const help = SUPPORT_EMAIL ? `mailto:${SUPPORT_EMAIL}` : SUPPORT_PHONE ? `tel:${SUPPORT_PHONE.replace(/\s+/g, '')}` : null;
  return [
    { href: `${profile}#settings`, label: 'Account settings', icon: <SettingsIcon /> },
    { href: `${profile}#security`, label: 'Password and security', icon: <LockIcon /> },
    portal === 'landlord'
      ? { href: '/landlord/onboarding', label: 'Verification and bank', icon: <ShieldIcon /> }
      : hasHome
        ? { href: '/tenant/maintenance', label: 'Maintenance', icon: <WrenchIcon /> }
        : { href: '/tenant/saved', label: 'Saved homes', icon: <HeartIcon /> },
    ...(help ? [{ href: help, label: 'Help and support', icon: <HelpIcon /> }] : []),
  ];
}

/**
 * The signed-in app, separate from the marketing site. A top bar on every screen: home search (tenants) or
 * "New listing" (landlords) and the account menu behind the profile photo. Large screens add the navy sidebar;
 * phones and tablets get a hamburger opening the same links and sign-out in a drawer.
 * Nothing here links out to the marketing pages; tenants search and book homes at /tenant/homes.
 * It only lays things out. Access is checked by each page and action (`requireTenant` / `requireLandlord` in
 * lib/dal.ts), because layouts don't re-run on every navigation.
 */
export function DashboardShell({ portal, children }: { portal: Portal; children: ReactNode }) {
  const label = `${PORTAL_LABEL[portal]} dashboard`;
  return (
    <div className="flex min-h-dvh flex-1 bg-bg">
      {/* Folds to a strip of icons with the hamburger in the top bar (SidebarToggle); `data-collapsed` marks it. */}
      <aside
        id={SIDEBAR_ID}
        suppressHydrationWarning
        className="group/sidebar logo-reversed sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-8 overflow-x-hidden bg-navy px-4 py-6 transition-[width,padding] duration-200 data-[collapsed]:w-[76px] data-[collapsed]:px-3 lg:flex motion-reduce:transition-none"
      >
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_RESTORE_SCRIPT }} />
        <Brand portal={portal} foldable />
        <Nav portal={portal} label={label} />
        <div className="mt-auto group-data-[collapsed]/sidebar:hidden">
          <SupportCard />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
            <div className="flex items-center gap-2 lg:hidden">
              <MobileMenu label={label} brand={<Brand portal={portal} small />}>
                <Nav portal={portal} label={label} />
                <div className="mt-auto flex flex-col gap-4">
                  <SupportCard />
                  <div className="border-t border-white/10 pt-4">
                    <Suspense fallback={<Skeleton className="h-11 w-full opacity-20" />}>
                      <DrawerAccount portal={portal} />
                    </Suspense>
                  </div>
                </div>
              </MobileMenu>
              <Brand portal={portal} small />
            </div>
            <SidebarToggle />
            {portal === 'tenant' ? (
              <Form action="/tenant/homes" role="search" className="relative hidden w-full max-w-sm md:block">
                <label htmlFor="top-search" className="sr-only">
                  Search homes by area or city
                </label>
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
                <input
                  id="top-search"
                  name="q"
                  placeholder="Search an area or city"
                  autoComplete="off"
                  className="w-full rounded-full border border-border bg-bg py-2.5 pr-4 pl-10 text-sm text-text placeholder:text-muted focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </Form>
            ) : (
              <div className="hidden md:block">
                <Link href="/landlord/listings/new" className={`${btn.secondary} ${btn.small}`}>
                  <PlusIcon className="h-4 w-4" /> New listing
                </Link>
              </div>
            )}
            <div className="ml-auto">
              <Suspense fallback={<Skeleton className="h-9 w-9 rounded-full" />}>
                <AccountMenu portal={portal} />
              </Suspense>
            </div>
          </div>
        </header>

        <main id="main" className="flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-10 lg:pt-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** The logo, linking to the dashboard home. `foldable`: in the sidebar, where only the house mark shows when it's folded. */
function Brand({ portal, small = false, foldable = false }: { portal: Portal; small?: boolean; foldable?: boolean }) {
  return (
    <Link
      href={PORTAL_HOME[portal]}
      aria-label={`${PORTAL_LABEL[portal]} dashboard home`}
      className={`px-1 ${foldable ? 'flex h-8 items-center group-data-[collapsed]/sidebar:justify-center group-data-[collapsed]/sidebar:px-0' : ''}`}
    >
      <Logo className={`${small ? 'h-[22px]' : 'h-7'} w-auto ${foldable ? 'shrink-0 group-data-[collapsed]/sidebar:hidden' : ''}`} />
      {foldable && <LogoMark className="hidden h-8 w-8 group-data-[collapsed]/sidebar:block" />}
    </Link>
  );
}

/** How to reach the SkyHaven team. Hidden until SUPPORT_PHONE or SUPPORT_EMAIL is set. */
function SupportCard() {
  if (!SUPPORT_PHONE && !SUPPORT_EMAIL) return null;
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-white/15 p-3.5 text-[13px] text-white/75">
      <p className="flex items-center gap-2 font-semibold text-white">
        <HelpIcon className="h-4 w-4" /> Need help?
      </p>
      <p>Talk to the SkyHaven team about a home, a payment or your account.</p>
      {SUPPORT_PHONE && (
        <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="font-semibold text-sky-line hover:underline">
          {SUPPORT_PHONE}
        </a>
      )}
      {SUPPORT_EMAIL && (
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold break-all text-sky-line hover:underline">
          {SUPPORT_EMAIL}
        </a>
      )}
    </div>
  );
}

/** Who is signed in, and the menu behind their photo, top right. Reads the session, so it streams in behind its own boundary. */
async function AccountMenu({ portal }: { portal: Portal }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const name = user.name ?? (user.phone ? formatPhoneForDisplay(user.phone) : null) ?? user.email ?? 'Your account';
  const detail = user.email ?? (user.phone ? formatPhoneForDisplay(user.phone) : null);
  return (
    <ProfileMenu
      name={name}
      detail={detail === name ? null : detail}
      photoUrl={user.photoUrl}
      profileHref={`${PORTAL_HOME[portal]}/profile`}
      items={profileMenuItems(portal, portal === 'tenant' && (await tenantHasHome()))}
    />
  );
}

/** Foot of the phone drawer: who is signed in (linking to their profile), and sign out. */
async function DrawerAccount({ portal }: { portal: Portal }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const name = user.name ?? user.phone ?? user.email ?? 'Your account';
  return (
    <div className="flex flex-col gap-3">
      <Link href={`${PORTAL_HOME[portal]}/profile`} className="flex min-w-0 items-center gap-3 rounded-lg px-1 text-white hover:text-sky-line">
        <Avatar label={name} photoUrl={user.photoUrl} size={36} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
      </Link>
      <form action={signOutAction}>
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
        >
          <LogOutIcon className="h-4 w-4" /> Sign out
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
