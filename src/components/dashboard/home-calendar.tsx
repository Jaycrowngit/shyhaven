'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { CalendarEvent, CalendarKind } from '@/lib/tenant';
import { ChevronLeftIcon, ChevronRightIcon } from '../ui';

const KIND: Record<CalendarKind, { label: string; dot: string }> = {
  rent: { label: 'Rent', dot: 'bg-verified' },
  move_in: { label: 'Move-in', dot: 'bg-primary' },
  confirm: { label: 'Report by', dot: 'bg-danger' },
  renewal: { label: 'Renewal', dot: 'bg-accent' },
  inspection: { label: 'Inspection', dot: 'bg-sky-line' },
  repair: { label: 'Repair', dot: 'bg-heading' },
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const monthOf = (date: string) => date.slice(0, 7);
const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
const dayLabel = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const shortDay = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).format(new Date(iso));

/** The days shown for a month: Monday-first weeks, padded with the neighbouring months' days. */
function monthGrid(month: string): { date: string; inMonth: boolean }[] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weeks = Math.ceil((lead + days) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1, 1 - lead + i));
    return { date: d.toISOString().slice(0, 10), inMonth: d.getUTCMonth() === m - 1 };
  });
}

/**
 * The tenant's home calendar: a month with a dot for each dated event (rent, move-in, renewal, inspections, repair
 * visits), and the chosen day's events beside it. Opens on this month with today selected.
 */
export function HomeCalendar({ events, today }: { events: CalendarEvent[]; today: string }) {
  const [month, setMonth] = useState(monthOf(today));
  const [selected, setSelected] = useState(today);
  const byDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return map;
  }, [events]);
  const chosen = byDate.get(selected) ?? [];
  const upcoming = events.filter((e) => e.date > today).slice(0, 4);

  return (
    <div className="@container">
      <div className="grid gap-5 p-4 @xl:grid-cols-[minmax(0,17.5rem)_minmax(0,1fr)] @xl:gap-6 sm:p-5">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-base font-bold text-heading" aria-live="polite">
              {monthLabel(month)}
            </p>
            <div className="flex items-center gap-1">
              {month !== monthOf(today) && (
                <button
                  type="button"
                  onClick={() => {
                    setMonth(monthOf(today));
                    setSelected(today);
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft"
                >
                  Today
                </button>
              )}
              <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month" className="rounded-lg p-1.5 text-muted hover:bg-bg hover:text-text">
                <ChevronLeftIcon className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month" className="rounded-lg p-1.5 text-muted hover:bg-bg hover:text-text">
                <ChevronRightIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="grid w-full max-w-[17.5rem] grid-cols-7 gap-0.5 text-center">
            {WEEKDAYS.map((d) => (
              <span key={d} className="pb-0.5 text-[10px] font-semibold tracking-wide text-muted uppercase" aria-hidden>
                {d.slice(0, 2)}
              </span>
            ))}
            {monthGrid(month).map(({ date, inMonth }) => {
              const dayEvents = byDate.get(date) ?? [];
              const isToday = date === today;
              const isSelected = date === selected;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => {
                    setSelected(date);
                    if (!inMonth) setMonth(monthOf(date));
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${dayLabel(date)}${dayEvents.length ? `, ${dayEvents.map((e) => e.title).join(', ')}` : ''}`}
                  className={`flex h-9 flex-col items-center justify-center gap-0.5 rounded-md text-[13px] transition-colors ${
                    isSelected ? 'bg-primary font-bold text-white' : isToday ? 'bg-primary-soft font-bold text-primary' : inMonth ? 'text-text hover:bg-bg' : 'text-muted/50 hover:bg-bg'
                  }`}
                >
                  <span className="leading-none tabular-nums">{Number(date.slice(8))}</span>
                  <span className="flex h-1 gap-0.5" aria-hidden>
                    {dayEvents.slice(0, 3).map((e, i) => (
                      <span key={i} className={`h-1 w-1 rounded-full ${isSelected ? 'bg-white' : KIND[e.kind].dot}`} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <ul className="flex max-w-[17.5rem] flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-muted" aria-label="Key">
            {(Object.keys(KIND) as CalendarKind[]).map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${KIND[k].dot}`} aria-hidden />
                {KIND[k].label}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-5 border-t border-border pt-5 @xl:border-t-0 @xl:border-l @xl:pt-0 @xl:pl-6">
          <section aria-label={dayLabel(selected)} className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-heading">{selected === today ? 'Today' : dayLabel(selected)}</p>
            {chosen.length === 0 ? <p className="text-sm text-muted">Nothing on this day.</p> : <EventList events={chosen} />}
          </section>
          {upcoming.length > 0 && (
            <section aria-label="Coming up" className="flex flex-col gap-2">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Coming up</p>
              <EventList events={upcoming} withDay />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function EventList({ events, withDay = false }: { events: CalendarEvent[]; withDay?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {events.map((e, i) => {
        const body = (
          <>
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${KIND[e.kind].dot}`} aria-hidden />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold text-text">{e.title}</span>
              <span className="truncate text-xs text-muted">
                {[withDay ? shortDay(e.date) : null, e.at ? timeLabel(e.at) : null, e.detail].filter(Boolean).join(' · ')}
              </span>
            </span>
          </>
        );
        return (
          <li key={`${e.kind}-${e.date}-${i}`}>
            {e.href ? (
              <Link href={e.href} className="-mx-2 flex gap-2.5 rounded-lg px-2 py-1 hover:bg-bg">
                {body}
              </Link>
            ) : (
              <div className="flex gap-2.5 py-1">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
