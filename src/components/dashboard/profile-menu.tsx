'use client';

import Link from 'next/link';
import { useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { signOutAction } from '@/app/actions/auth';
import { Avatar } from '../avatar';
import { ChevronDownIcon, LogOutIcon } from '../ui';

export interface ProfileMenuItem {
  href: string;
  label: string;
  icon: ReactNode;
}

/**
 * The account button (the profile photo) and its menu: who is signed in, links to the profile, settings and help,
 * and sign out. A native popover, so a tap outside or Escape closes it; tapping a link closes it too.
 * Top right of the dashboard's top bar: the photo on phones, photo and name on large screens.
 */
export function ProfileMenu({
  name,
  detail,
  photoUrl,
  profileHref,
  items,
}: {
  name: string;
  /** Email or phone, under the name. */
  detail: string | null;
  photoUrl?: string | null;
  profileHref: string;
  items: ProfileMenuItem[];
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('a')) ref.current?.hidePopover();
  };

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Your account"
        className="group flex items-center gap-2.5 rounded-full p-0.5 lg:rounded-xl lg:py-1 lg:pr-2.5 lg:pl-1 lg:hover:bg-bg"
      >
        <span className="rounded-full ring-2 ring-transparent ring-offset-2 ring-offset-surface transition-shadow group-hover:ring-primary/40 group-focus-visible:ring-primary lg:ring-0 lg:ring-offset-0">
          <Avatar label={name} photoUrl={photoUrl} size={36} />
        </span>
        <span className="hidden max-w-[12rem] truncate text-sm font-semibold text-heading lg:block">{name}</span>
        <ChevronDownIcon className="hidden h-4 w-4 shrink-0 text-muted lg:block" />
      </button>

      <div
        ref={ref}
        id={id}
        popover="auto"
        onClick={onClick}
        className="fixed inset-auto top-[68px] right-3 m-0 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl border border-border bg-surface p-1.5 text-text shadow-[0_24px_60px_-20px_rgba(14,42,71,0.45)] transition-[opacity,translate,display,overlay] transition-discrete duration-150 starting:open:-translate-y-1 starting:open:opacity-0 sm:right-6 lg:right-10"
      >
        <Link href={profileHref} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-bg">
          <Avatar label={name} photoUrl={photoUrl} size={44} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold text-heading">{name}</span>
            {detail && <span className="truncate text-xs text-muted">{detail}</span>}
            <span className="mt-0.5 text-xs font-semibold text-primary">View profile</span>
          </span>
        </Link>

        <ul className="my-1.5 flex flex-col border-y border-border py-1.5">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-bg">
                <span className="shrink-0 text-muted [&>svg]:h-[18px] [&>svg]:w-[18px]">{item.icon}</span>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <form action={signOutAction}>
          <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium text-danger hover:bg-danger/10">
            <LogOutIcon className="h-[18px] w-[18px]" /> Sign out
          </button>
        </form>
      </div>
    </>
  );
}
