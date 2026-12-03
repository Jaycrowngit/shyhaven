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
   * The longest match wins, so "New listing" beats "Overview". An unknown page highlights nothing.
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

function Links({ items, active, layout }: { items: DashboardNavItem[]; active: string | null; layout: 'sidebar' | 'tabs' }) {
  return items.map((item) => {
    const on = item.href === active;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={on ? 'page' : undefined}
        className={
          layout === 'sidebar'
            ? `flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] font-medium transition-colors ${
                on ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-bg hover:text-text'
              }`
            : `-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                on ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-text'
              }`
        }
      >
        <span className="shrink-0 [&>svg]:h-[18px] [&>svg]:w-[18px]">{item.icon}</span>
        {item.label}
      </Link>
    );
  });
}

function ActiveLinks(props: { items: DashboardNavItem[]; layout: 'sidebar' | 'tabs' }) {
  const pathname = usePathname();
  return <Links {...props} active={activeHref(props.items, pathname)} />;
}

/**
 * The dashboard's navigation, with the current page highlighted. Reads the URL, so it renders inside <Suspense>;
 * the fallback is the same links without highlighting, so nothing shifts.
 */
export function DashboardNav({ items, layout, label }: { items: DashboardNavItem[]; layout: 'sidebar' | 'tabs'; label: string }) {
  return (
    <nav aria-label={label} className={layout === 'sidebar' ? 'flex flex-col gap-1' : 'flex gap-1 overflow-x-auto border-b border-border px-4 sm:px-6'}>
      <Suspense fallback={<Links items={items} active={null} layout={layout} />}>
        <ActiveLinks items={items} layout={layout} />
      </Suspense>
    </nav>
  );
}
