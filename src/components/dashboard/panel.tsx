import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRightIcon, card } from '../ui';

/** A dashboard card with a title bar (and an optional "View all" link) over its content. */
export function Panel({
  title,
  href,
  linkLabel = 'View all',
  children,
  className = '',
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = `panel-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={id} className={`${card} flex min-w-0 flex-col overflow-hidden rounded-2xl ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 id={id} className="font-display text-base font-bold text-heading">
          {title}
        </h2>
        {href && (
          <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            {linkLabel} <ArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** One short line inside a panel when it has nothing to show. */
export function PanelEmpty({ icon, children, action }: { icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 py-10 text-center">
      {icon && <span className="flex h-11 w-11 items-center justify-center rounded-full bg-bg text-muted [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
      <p className="text-sm text-muted">{children}</p>
      {action}
    </div>
  );
}

const TONE = {
  primary: 'bg-primary-soft text-primary',
  verified: 'bg-verified/10 text-verified',
  accent: 'bg-accent/15 text-[color-mix(in_srgb,var(--sh-accent)_70%,var(--sh-text))]',
  navy: 'bg-heading/10 text-heading',
} as const;

/** A figure on a card: coloured icon, the value, a short label. Links somewhere when `href` is given. */
export function StatCard({
  icon,
  label,
  value,
  hint,
  href,
  tone = 'primary',
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
  href?: string;
  tone?: keyof typeof TONE;
}) {
  return (
    <div
      className={`${card} group @container relative rounded-2xl transition-shadow ${href ? 'hover:shadow-[0_16px_40px_-24px_rgba(14,42,71,0.45)]' : ''}`}
    >
      <div className="flex flex-col gap-3 p-4 @[16.5rem]:flex-row @[16.5rem]:items-center @[16.5rem]:gap-4 @[16.5rem]:p-5">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${TONE[tone]}`}>{icon}</span>
        <div className="flex min-w-0 flex-col">
          <p className="truncate text-sm font-medium text-muted">
            {href ? (
              <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl">
                {label}
              </Link>
            ) : (
              label
            )}
          </p>
          <p className="font-display text-xl font-extrabold text-heading tabular-nums sm:text-2xl">{value}</p>
          {hint && <p className="truncate text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {href && <ArrowRightIcon className="absolute top-3.5 right-3.5 h-4 w-4 -rotate-45 text-muted transition-colors group-hover:text-primary" />}
    </div>
  );
}
