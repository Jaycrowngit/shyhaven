import { dateChip } from '@/lib/format';

/** Calendar-style chip for an inspection or move-in: weekday over the day number, in Lagos time. */
export function DateChip({ iso, muted = false }: { iso: string; muted?: boolean }) {
  const d = dateChip(iso);
  return (
    <div className={`flex w-14 shrink-0 flex-col items-center rounded-[10px] py-1.5 ${muted ? 'bg-bg' : 'bg-primary-soft'}`} aria-hidden>
      <span className={`text-[11px] font-bold ${muted ? 'text-muted' : 'text-primary'}`}>{d.weekday}</span>
      <span className="font-display text-xl leading-tight font-extrabold text-heading">{d.day}</span>
    </div>
  );
}
