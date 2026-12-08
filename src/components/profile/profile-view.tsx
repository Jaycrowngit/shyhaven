import type { ReactNode } from 'react';
import { card, Skeleton } from '@/components/ui';
import { requireLandlord, requireTenant } from '@/lib/dal';
import { formatMonthYear, formatPhoneForDisplay } from '@/lib/format';
import { PORTAL_LABEL, type Portal } from '@/lib/portal';
import { DeleteAccount, EmailRow, NameRow, PasswordRow, PhotoPicker, StaticRow } from './profile-forms';


/** The profile page for either dashboard: a header with the photo, then one compact list of settings. */
export async function ProfileView({ portal }: { portal: Portal }) {
  const { user } = await (portal === 'tenant' ? requireTenant('/tenant/profile') : requireLandlord('/landlord/profile'));
  const label = user.name ?? user.phone ?? user.email ?? 'Your account';
  const phone = user.phone ? formatPhoneForDisplay(user.phone) : null;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="logo-reversed relative flex flex-col items-center gap-5 overflow-hidden rounded-[18px] bg-navy px-6 py-8 text-center text-white sm:flex-row sm:gap-7 sm:px-8 sm:text-left">
        {/* A low sun in the corner, echoing the landing page. */}
        <span className="pointer-events-none absolute -right-20 -bottom-32 hidden h-72 w-72 rounded-full border border-accent/25 sm:block" aria-hidden />
        <span className="pointer-events-none absolute -right-6 -bottom-20 hidden h-44 w-44 rounded-full border-2 border-accent/50 sm:block" aria-hidden />
        <PhotoPicker label={label} photoUrl={user.photoUrl ?? null} />
        <div className="relative flex min-w-0 flex-col gap-2">
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{user.name ?? 'Add your name'}</h1>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-white/70 sm:justify-start">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white">{PORTAL_LABEL[portal]}</span>
            {user.createdAt && <span>Member since {formatMonthYear(user.createdAt)}</span>}
          </div>
        </div>
      </header>

      <Group id="settings" title="Personal details">
        <NameRow name={user.name} />
        <EmailRow email={user.email} />
        <StaticRow label="Phone" value={phone ?? 'Not added'} note="Contact support to change" />
      </Group>

      <Group id="security" title="Sign-in and security">
        <PasswordRow hasPassword={user.hasPassword !== false} />
      </Group>

      <DeleteAccount />
    </div>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-2">
      <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <div className={`${card} divide-y divide-border`}>{children}</div>
    </section>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="flex max-w-3xl flex-col gap-6" aria-busy="true" aria-label="Loading your profile">
      <Skeleton className="h-44 w-full rounded-[18px]" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
