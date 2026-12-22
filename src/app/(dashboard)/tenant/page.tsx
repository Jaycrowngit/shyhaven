import type { Metadata } from 'next';
import Form from 'next/form';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { PasswordResetNotice } from '@/components/dashboard/dashboard-shell';
import { InspectionRow } from '@/components/dashboard/inspection-row';
import { Panel, PanelEmpty, StatCard } from '@/components/dashboard/panel';
import { RentalCard } from '@/components/dashboard/rental-card';
import { WelcomeCard } from '@/components/dashboard/welcome-card';
import { ListingCard } from '@/components/listing-card';
import { Badge, btn, CalendarIcon, card, CheckIcon, HeartIcon, input, KeyIcon, PinIcon, SearchIcon, ShieldIcon, Skeleton, WalletIcon, WrenchIcon } from '@/components/ui';
import { HelpCard } from '@/components/dashboard/help-card';
import { HomeCalendar } from '@/components/dashboard/home-calendar';
import { MaintenanceItem } from '@/components/dashboard/maintenance';
import { api, ifLive } from '@/lib/api';
import { requireTenant } from '@/lib/dal';
import { formatDate, formatDateTime, formatMoney, MAINTENANCE_CATEGORY_LABEL, timeUntil } from '@/lib/format';
import {
  ACTIVE_BOOKING,
  bookingProgress,
  type CurrentHome,
  currentHome,
  homeCalendar,
  lagosDate,
  moneyHeld,
  type NextStep,
  nextStep,
  RENEWAL_NOTICE_DAYS,
  upcomingInspections,
} from '@/lib/tenant';
import type { Booking, Inspection, ListingSummary, User } from '@/lib/types';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false } };

export default function TenantDashboard({ searchParams }: PageProps<'/tenant'>) {
  return (
    <>
      <Suspense>
        <PasswordResetNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const { user, token } = await requireTenant('/tenant');
  const [bookings, inspections, saved] = await Promise.all([api.myBookings(token), api.myInspections(token), api.savedListings(token)]);
  const now = new Date();
  // Two dashboards: looking for a home, then, from the moment the rent is paid, living in it.
  const home = currentHome(bookings, now);
  const data = { user, now, bookings, inspections, saved };
  return home ? <HomeDashboard {...data} home={home} token={token} /> : <SearchDashboard {...data} />;
}

interface DashboardData {
  user: User;
  now: Date;
  bookings: Booking[];
  inspections: Inspection[];
  saved: ListingSummary[];
}

/** Before a home is secured: find one, inspect it, pay for it. */
function SearchDashboard({ user, now, bookings, inspections, saved }: DashboardData) {
  const step = nextStep(bookings, inspections, now);
  const active = bookings.filter((b) => ACTIVE_BOOKING.includes(b.status));
  const upcoming = upcomingInspections(inspections, now);
  const held = moneyHeld(bookings);

  return (
    <div className="flex flex-col gap-6">
      <WelcomeCard
        portal="tenant"
        user={user}
        now={now}
        action={
          <Link href="/tenant/homes" className={btn.accent}>
            <SearchIcon className="h-[18px] w-[18px]" /> Find a home
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<KeyIcon />} label="Active rentals" value={String(active.length)} href="/tenant/bookings" />
        <StatCard icon={<ShieldIcon />} tone="verified" label="Held safely" value={formatMoney(held)} href="/tenant/bookings" />
        <StatCard icon={<CalendarIcon />} tone="accent" label="Inspections" value={String(upcoming.length)} href="/tenant/inspections" />
        <StatCard icon={<HeartIcon />} tone="navy" label="Saved homes" value={String(saved.length)} href="/tenant/saved" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          {step.kind !== 'start' && <NextStepCard step={step} now={now} />}
          <Panel title="Your rentals" href="/tenant/bookings">
            {active.length === 0 ? (
              <PanelEmpty
                icon={<KeyIcon />}
                action={
                  <Link href="/tenant/homes" className={`${btn.secondary} ${btn.small}`}>
                    Browse homes
                  </Link>
                }
              >
                No rentals in progress.
              </PanelEmpty>
            ) : (
              <ul className="divide-y divide-border">
                {active.map((b) => (
                  <li key={b.id}>
                    <RentalCard booking={b} flat />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Upcoming inspections" href="/tenant/inspections">
          {upcoming.length === 0 ? (
            <PanelEmpty icon={<CalendarIcon />}>No visits booked.</PanelEmpty>
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.slice(0, 4).map((i) => (
                <li key={i.id}>
                  <InspectionRow inspection={i} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Saved homes" href={saved.length ? '/tenant/saved' : undefined} linkLabel={`View all ${saved.length}`}>
        {saved.length === 0 ? <PanelEmpty icon={<HeartIcon />}>Tap the heart on a home to save it here.</PanelEmpty> : <SavedStrip homes={saved} />}
      </Panel>
    </div>
  );
}

const shortDate = (date: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

/** After the rent is paid: the home, its calendar, repairs, and SkyHaven's help line. */
async function HomeDashboard({ user, now, bookings, inspections, home, token }: DashboardData & { home: CurrentHome; token: string }) {
  // Maintenance is newer than the rest of the API: if it isn't reachable, the dashboard still shows.
  const [maintenance, cities] = await Promise.all([
    ifLive(api.myMaintenance(token))
      .catch(() => null)
      .then((m) => m ?? []),
    api.cities().catch(() => [] as string[]),
  ]);
  const today = lagosDate(now);
  const step = nextStep(bookings, inspections, now);
  const stepBooking = 'booking' in step ? step.booking : null;
  const showStep = step.kind !== 'start' && step.kind !== 'inspection' && stepBooking?.id !== home.booking.id;
  const otherRentals = bookings.filter((b) => ACTIVE_BOOKING.includes(b.status) && b.id !== home.booking.id);
  const held = moneyHeld(bookings);
  const openRepairs = maintenance.filter((m) => m.status === 'received' || m.status === 'scheduled');
  const nextVisit = openRepairs.flatMap((m) => (m.status === 'scheduled' && m.visitAt ? [m.visitAt] : [])).sort()[0];
  const events = homeCalendar(home, inspections, maintenance, (c) => MAINTENANCE_CATEGORY_LABEL[c]);
  const next = events.find((e) => e.date >= today);
  const bookingHref = `/tenant/bookings/${home.booking.id}`;

  return (
    <div className="flex flex-col gap-6">
      <WelcomeCard
        portal="tenant"
        user={user}
        now={now}
        action={
          <Link href="/tenant/maintenance#new" className={btn.accent}>
            <WrenchIcon className="h-[18px] w-[18px]" /> Request a repair
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {home.phase === 'living' ? (
          <StatCard
            icon={<CalendarIcon />}
            tone="accent"
            label="Rent renews in"
            value={home.daysLeft > RENEWAL_NOTICE_DAYS ? `${Math.floor(home.daysLeft / 30.4)} months` : `${home.daysLeft} days`}
            hint={formatDate(home.renewsOn)}
            href={bookingHref}
          />
        ) : (
          <StatCard
            icon={<KeyIcon />}
            tone="accent"
            label={home.phase === 'confirm' ? 'Move-in' : 'Move-in in'}
            value={home.phase === 'confirm' ? 'Confirm it' : `${home.daysToMoveIn} ${home.daysToMoveIn === 1 ? 'day' : 'days'}`}
            hint={formatDate(home.booking.moveInDate)}
            href={bookingHref}
          />
        )}
        {held ? (
          <StatCard icon={<ShieldIcon />} tone="verified" label="Held safely" value={formatMoney(held)} hint="Until you confirm move-in" href={bookingHref} />
        ) : (
          <StatCard icon={<WalletIcon />} tone="verified" label="Rent paid" value={formatMoney(home.booking.price.rent, home.booking.currency)} hint="For this year" href={bookingHref} />
        )}
        <StatCard
          icon={<WrenchIcon />}
          label="Open repairs"
          value={String(openRepairs.length)}
          hint={nextVisit ? `Visit ${shortDate(lagosDate(new Date(nextVisit)))}` : openRepairs.length ? 'Visit being arranged' : 'Nothing to fix'}
          href="/tenant/maintenance"
        />
        <StatCard
          icon={<CalendarIcon />}
          tone="navy"
          label="Next date"
          value={next ? (next.date === today ? 'Today' : shortDate(next.date)) : 'None'}
          hint={next?.title}
          href={next?.href}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <HomeCard home={home} />
          {showStep && <NextStepCard step={step} now={now} />}

          <Panel title="Calendar">
            <HomeCalendar events={events} today={today} />
          </Panel>

          <Panel title="Maintenance" href="/tenant/maintenance">
            {openRepairs.length === 0 ? (
              <PanelEmpty
                icon={<WrenchIcon />}
                action={
                  <Link href="/tenant/maintenance#new" className={`${btn.secondary} ${btn.small}`}>
                    Report a problem
                  </Link>
                }
              >
                Nothing needs fixing right now.
              </PanelEmpty>
            ) : (
              <ul className="divide-y divide-border">
                {openRepairs.slice(0, 3).map((m) => (
                  <li key={m.id}>
                    <MaintenanceItem request={m} compact />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {otherRentals.length > 0 && (
            <Panel title="Your other rentals" href="/tenant/bookings">
              <ul className="divide-y divide-border">
                {otherRentals.map((b) => (
                  <li key={b.id}>
                    <RentalCard booking={b} flat />
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <HelpCard />
          <TenancyPanel home={home} />
          <RentForSomeone cities={cities} />
        </div>
      </div>
    </div>
  );
}

const HOME_BADGE: Record<CurrentHome['phase'], { tone: 'verified' | 'warning'; label: (b: Booking) => string }> = {
  moving_in: { tone: 'verified', label: () => 'Paid · held safely' },
  confirm: { tone: 'warning', label: () => 'Confirm move-in' },
  living: { tone: 'verified', label: (b) => `Moved in ${formatDate(b.moveInDate)}` },
};

/**
 * The tenant's home, from the moment the rent is paid: photo, address and landlord, then what's next for it —
 * the countdown to move-in, confirming the move-in, or how far into the year's rent they are.
 */
function HomeCard({ home }: { home: CurrentHome }) {
  const b = home.booking;
  const badge = HOME_BADGE[home.phase];
  return (
    <section aria-labelledby="your-home" className={`${card} overflow-hidden rounded-2xl`}>
      <div className="grid sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div className="relative h-48 bg-border/40 sm:h-full sm:min-h-56">
          <Image src={b.listing.coverPhoto.url} alt="" fill sizes="(min-width: 640px) 240px, 100vw" className="object-cover" />
        </div>
        <div className="flex min-w-0 flex-col gap-4 p-6">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold tracking-[0.08em] text-primary uppercase">{home.phase === 'living' ? 'Your home' : 'Your new home'}</p>
              <Badge tone={badge.tone}>
                {badge.tone === 'verified' && <CheckIcon className="h-3 w-3" />} {badge.label(b)}
              </Badge>
            </div>
            <h2 id="your-home" className="font-display text-xl leading-snug font-extrabold text-heading">
              {b.listing.title}
            </h2>
            <p className="flex items-start gap-1.5 text-sm text-muted">
              <PinIcon className="mt-0.5 h-4 w-4 shrink-0" />
              {b.address ?? [b.listing.area, b.listing.city].filter(Boolean).join(', ')}
            </p>
          </div>

          {home.phase === 'living' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold text-heading">Month {home.month} of 12</span>
                <span className="text-muted">Renews {formatDate(home.renewsOn)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-border" aria-hidden>
                <div className={`h-full rounded-full ${home.renewalSoon ? 'bg-accent' : 'bg-verified'}`} style={{ width: `${(home.month / 12) * 100}%` }} />
              </div>
            </div>
          )}
          {home.phase === 'moving_in' && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-bg px-4 py-3">
              <span className="font-display text-2xl font-extrabold text-heading tabular-nums">{home.daysToMoveIn}</span>
              <span className="text-sm leading-tight text-muted">
                {home.daysToMoveIn === 1 ? 'day' : 'days'} to move-in
                <span className="block font-semibold text-text">{formatDate(b.moveInDate)}</span>
              </span>
              <span className="ml-auto flex items-center gap-1.5 text-sm text-muted">
                <ShieldIcon className="h-4 w-4 text-verified" /> {formatMoney(b.price.tenantTotal, b.currency)} held
              </span>
            </div>
          )}
          {home.phase === 'confirm' && (
            <p className="text-[15px] text-muted">
              Moved in? Confirm it and your landlord is paid.
              {b.autoReleaseAt && (
                <>
                  {' '}
                  Problem? Report it before <b className="text-text">{formatDateTime(b.autoReleaseAt)}</b>.
                </>
              )}
            </p>
          )}

          <div className="mt-auto flex flex-wrap gap-2.5">
            {home.phase === 'confirm' && (
              <Link href={`/tenant/bookings/${b.id}`} className={`${btn.primary} ${btn.small}`}>
                Confirm move-in
              </Link>
            )}
            <Link href={`/tenant/bookings/${b.id}`} className={`${btn.secondary} ${btn.small}`}>
              {home.phase === 'confirm' ? 'Report a problem' : 'View details'}
            </Link>
          </div>
        </div>
      </div>
      {home.renewalSoon && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-accent/30 bg-accent/10 px-6 py-3 text-sm">
          <p>
            <b>Rent renews in {home.daysLeft} {home.daysLeft === 1 ? 'day' : 'days'}.</b> Talk to your landlord, or look around.
          </p>
          <Link href="/tenant/homes" className="font-semibold text-primary hover:underline">
            Find a home
          </Link>
        </div>
      )}
    </section>
  );
}

/** For a tenant who already has their home: find one for family or a friend, starting from a location. */
function RentForSomeone({ cities }: { cities: string[] }) {
  return (
    <section aria-labelledby="for-someone" className={`${card} flex flex-col gap-4 rounded-2xl p-5`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-[color-mix(in_srgb,var(--sh-accent)_70%,var(--sh-text))]">
          <KeyIcon className="h-5 w-5" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 id="for-someone" className="font-display text-base font-bold text-heading">
            Renting for someone else?
          </h2>
          <p className="text-sm text-muted">Find a verified home for family or a friend, with the same protected rent.</p>
        </div>
      </div>
      <Form action="/tenant/homes" className="flex flex-col gap-2.5">
        <label htmlFor="for-someone-city" className="text-sm font-semibold">
          Pick a location
        </label>
        <select id="for-someone-city" name="city" defaultValue="" className={input}>
          <option value="">Anywhere in Nigeria</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button type="submit" className={btn.secondary}>
          <SearchIcon className="h-4 w-4" /> Find homes
        </button>
      </Form>
    </section>
  );
}

/** The figures of the tenancy, beside the home card. */
function TenancyPanel({ home }: { home: CurrentHome }) {
  const b = home.booking;
  const living = home.phase === 'living';
  const rows: [string, string][] = [
    [living ? 'Moved in' : 'Move-in', formatDate(b.moveInDate)],
    [living ? 'Renews' : 'Rent covers to', formatDate(home.renewsOn)],
    ['Rent', `${formatMoney(b.price.rent, b.currency)} / year`],
    ...(b.price.cautionDeposit > 0 ? [['Caution deposit', formatMoney(b.price.cautionDeposit, b.currency)] as [string, string]] : []),
    ...(!living ? [['Held safely', formatMoney(b.price.tenantTotal, b.currency)] as [string, string]] : []),
    ...(b.landlordContact ? [['Landlord', b.landlordContact.name] as [string, string]] : []),
  ];
  return (
    <Panel title={living ? 'Tenancy' : 'Your rent'} href={`/tenant/bookings/${b.id}`} linkLabel="Details">
      <dl className="divide-y divide-border">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="truncate text-right font-semibold text-heading tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

interface StepContent {
  eyebrow: string;
  title: string;
  body: ReactNode;
  href: string;
  cta: string;
  secondary?: { href: string; label: string };
  /** Shown beside the text when money is involved: what SkyHaven holds (or is waiting for) and where it is in the flow. */
  money?: { label: string; amount: string; booking: Booking; footer: ReactNode };
}

/**
 * The single most useful thing to do now, with the money it concerns beside it.
 * Not shown to a tenant with nothing on the go: the welcome card's "Find a home" already covers that.
 */
function NextStepCard({ step, now }: { step: Exclude<NextStep, { kind: 'start' }>; now: Date }) {
  const c = ((): StepContent => {
    switch (step.kind) {
      case 'pay': {
        const b = step.booking;
        return {
          eyebrow: 'Action needed',
          title: `Finish paying for ${b.listing.title}`,
          body: 'Paying reserves the home for you.',
          href: `/tenant/bookings/${b.id}`,
          cta: 'Pay now',
          money: {
            label: 'To pay',
            amount: formatMoney(b.price.tenantTotal, b.currency),
            booking: b,
            footer: b.expiresAt ? (
              <>
                Lapses in <b className="text-white">{timeUntil(b.expiresAt, now)}</b>
              </>
            ) : (
              'Held until you move in'
            ),
          },
        };
      }
      case 'dispute': {
        const b = step.booking;
        return {
          eyebrow: 'In review',
          title: 'We’re looking into your report',
          body: 'Your money stays held until we decide.',
          href: `/tenant/bookings/${b.id}`,
          cta: 'View booking',
          money: { label: 'Held during review', amount: formatMoney(b.price.tenantTotal, b.currency), booking: b, footer: 'Nothing is released yet' },
        };
      }
      case 'confirm_move_in': {
        const b = step.booking;
        return {
          eyebrow: 'Action needed',
          title: 'Moved in? Confirm it.',
          body: b.autoReleaseAt ? (
            <>
              Something wrong? Report it before <b className="text-text">{formatDateTime(b.autoReleaseAt)}</b>.
            </>
          ) : (
            'Your landlord is paid once you confirm.'
          ),
          href: `/tenant/bookings/${b.id}`,
          cta: 'Confirm move-in',
          secondary: { href: `/tenant/bookings/${b.id}`, label: 'Report a problem' },
          money: {
            label: 'Held safely',
            amount: formatMoney(b.price.tenantTotal, b.currency),
            booking: b,
            footer: b.autoReleaseAt ? (
              <>
                Releases in <b className="text-white">{timeUntil(b.autoReleaseAt, now)}</b>
              </>
            ) : (
              'Released after you confirm'
            ),
          },
        };
      }
      case 'move_in_soon': {
        const b = step.booking;
        return {
          eyebrow: 'Next step',
          title: `You move in on ${formatDate(b.moveInDate)}`,
          body: 'Collect the keys on the day, then confirm here.',
          href: `/tenant/bookings/${b.id}`,
          cta: 'View booking',
          money: {
            label: 'Held safely',
            amount: formatMoney(b.price.tenantTotal, b.currency),
            booking: b,
            footer: (
              <>
                Move-in in <b className="text-white">{timeUntil(b.moveInDate, now)}</b>
              </>
            ),
          },
        };
      }
      case 'inspection':
        return {
          eyebrow: 'Next step',
          title: `Inspection ${formatDateTime(step.inspection.slotAt)}`,
          body: `${step.inspection.status === 'confirmed' ? 'Confirmed' : 'Awaiting the landlord'} · ${step.inspection.listing.title}`,
          href: `/tenant/homes/${step.inspection.listing.slug}`,
          cta: 'View home',
        };
    }
  })();

  return (
    <section aria-label="Next step" className={`${card} grid overflow-hidden rounded-2xl ${c.money ? 'md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]' : ''}`}>
      <div className="flex flex-col gap-2.5 p-6">
        <p className="text-xs font-bold tracking-[0.08em] text-primary uppercase">{c.eyebrow}</p>
        <h2 className="font-display text-xl leading-snug font-extrabold text-heading">{c.title}</h2>
        <p className="text-[15px] text-muted">{c.body}</p>
        <div className="mt-auto flex flex-wrap gap-2.5 pt-3">
          <Link href={c.href} className={btn.primary}>
            {c.cta}
          </Link>
          {c.secondary && (
            <Link href={c.secondary.href} className={btn.secondary}>
              {c.secondary.label}
            </Link>
          )}
        </div>
      </div>
      {c.money && <MoneyPanel {...c.money} />}
    </section>
  );
}

/** Navy panel: the amount, the three-step progress and a countdown. */
function MoneyPanel({ label, amount, booking, footer }: NonNullable<StepContent['money']>) {
  const at = bookingProgress(booking.status) ?? 1;
  const steps = ['Booked', 'Paid', 'Moved in'];
  return (
    <div className="flex flex-col gap-4 bg-navy p-6 text-white/75">
      <p className="flex items-center gap-2 text-sm">
        <ShieldIcon className="h-[18px] w-[18px] text-sky-line" /> {label}
      </p>
      <p className="font-display text-3xl font-extrabold text-white tabular-nums">{amount}</p>
      <ol className="grid grid-cols-3 gap-2 text-xs" aria-label="Progress">
        {steps.map((s, i) => {
          const done = i < at;
          const current = i === at;
          return (
            <li key={s} className="flex flex-col gap-1.5" aria-current={current ? 'step' : undefined}>
              <span className={`h-1.5 rounded-full ${done ? 'bg-[#3ec2ac]' : current ? 'bg-accent' : 'bg-white/20'}`} />
              <span className={done ? 'text-white' : current ? 'font-semibold text-accent' : ''}>{s}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-auto border-t border-white/15 pt-3 text-[13px]">{footer}</p>
    </div>
  );
}

/** The most recently saved homes: a row that scrolls sideways on phones, a grid on larger screens. */
function SavedStrip({ homes }: { homes: ListingSummary[] }) {
  return (
    <div className="@container">
      <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto p-4 @xl:grid @xl:grid-cols-2 @xl:overflow-visible @xl:p-5 @4xl:grid-cols-3 @6xl:grid-cols-4">
        {homes.slice(0, 4).map((home) => (
          <li key={home.id} className="flex w-[78%] shrink-0 snap-start @xl:w-auto @4xl:nth-4:hidden @6xl:nth-4:flex">
            <ListingCard listing={home} base="/tenant/homes" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your dashboard">
      <Skeleton className="h-36 w-full rounded-[18px]" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}
