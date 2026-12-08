'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /**
   * Paths this item owns besides its own `href` (each with everything under it). Defaults to `[href]`.
   * The longest match wins, so "New listing" beats "Dashboard". An unknown page highlights nothing.
   */
  owns?: string[];
}

/** Picks the single item that owns the current path. */
function activeHref(items: DashboardNavItem[], pathname: string): string | null {
  let best: { href: string; score: number } | null = null;
  for (const item of items) {
    if (pathname === item.href) return item.href;
    for (const p of item.owns ?? [item.href]) {
      if ((pathname === p || pathname.startsWith(`${p}/`)) && (!best || p.length > best.score)) best = { href: item.href, score: p.length };
    }
  }
  return best?.href ?? null;
}

function Links({ items, active }: { items: DashboardNavItem[]; active: string | null }) {
  return items.map((item) => {
    const on = item.href === active;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={on ? 'page' : undefined}
        title={item.label}
        className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] transition-colors group-data-[collapsed]/sidebar:justify-center group-data-[collapsed]/sidebar:px-0 ${
          on ? 'bg-white/10 font-semibold text-white' : 'font-medium text-white/70 hover:bg-white/5 hover:text-white'
        }`}
      >
        <span className="shrink-0 [&>svg]:h-[18px] [&>svg]:w-[18px]">{item.icon}</span>
        <span className="truncate group-data-[collapsed]/sidebar:sr-only">{item.label}</span>
      </Link>
    );
  });
}

function ActiveLinks({ items }: { items: DashboardNavItem[] }) {
  const pathname = usePathname();
  return <Links items={items} active={activeHref(items, pathname)} />;
}

/**
 * The dashboard's links on navy: the sidebar on large screens, and the hamburger drawer on phones and tablets.
 * The current page is highlighted. Reads the URL, so it renders inside <Suspense>; the fallback is the same links
 * without highlighting, so nothing shifts.
 */
export function DashboardNav({ items, label }: { items: DashboardNavItem[]; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1">
      <Suspense fallback={<Links items={items} active={null} />}>
        <ActiveLinks items={items} />
      </Suspense>
    </nav>
  );
}
