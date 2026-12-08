import Image from 'next/image';

/** Up to two initials from a name, phone or email. */
export function initialsOf(label: string): string {
  return (
    label
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  );
}

/** The account's photo, or its initials on a tinted circle. Decorative: the name is always shown next to it. */
export function Avatar({ label, photoUrl, size = 36 }: { label: string; photoUrl?: string | null; size?: number }) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft font-bold text-primary"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      aria-hidden
    >
      {photoUrl ? <Image src={photoUrl} alt="" fill sizes={`${size}px`} className="object-cover" /> : initialsOf(label)}
    </span>
  );
}
