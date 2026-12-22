import 'server-only';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SUPPORT_EMAIL, SUPPORT_HOURS, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/config';
import { btn, ChatIcon, ClockIcon, HelpIcon, MailIcon, PhoneIcon, WrenchIcon } from '../ui';

const tel = (n: string) => `tel:${n.replace(/[^\d+]/g, '')}`;
/** wa.me wants the number in international form without the plus: 2348012345678. */
const whatsapp = (n: string) => {
  const digits = n.replace(/\D/g, '');
  return `https://wa.me/${digits.startsWith('0') ? `234${digits.slice(1)}` : digits}`;
};

/**
 * How a tenant reaches the SkyHaven team (never the landlord directly): call, WhatsApp and email, whichever are set
 * (SUPPORT_PHONE, SUPPORT_WHATSAPP, SUPPORT_EMAIL). Without any, it points to the maintenance form.
 */
export function HelpCard() {
  const contacts = [
    SUPPORT_PHONE && { href: tel(SUPPORT_PHONE), label: 'Call us', detail: SUPPORT_PHONE, icon: <PhoneIcon className="h-[18px] w-[18px]" />, primary: true },
    SUPPORT_WHATSAPP && { href: whatsapp(SUPPORT_WHATSAPP), label: 'WhatsApp', detail: SUPPORT_WHATSAPP, icon: <ChatIcon className="h-[18px] w-[18px]" />, external: true },
    SUPPORT_EMAIL && { href: `mailto:${SUPPORT_EMAIL}`, label: 'Email', detail: SUPPORT_EMAIL, icon: <MailIcon className="h-[18px] w-[18px]" /> },
  ].filter(Boolean) as { href: string; label: string; detail: string; icon: ReactNode; primary?: boolean; external?: boolean }[];

  return (
    <section aria-labelledby="help" className="logo-reversed relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-navy p-5 text-white">
      <span className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full border border-accent/30" aria-hidden />
      <div className="relative flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sky-line">
          <HelpIcon className="h-5 w-5" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 id="help" className="font-display text-base font-bold">
            Need help? Talk to SkyHaven
          </h2>
          <p className="text-sm text-white/70">About your home, your rent or a repair. You don’t need to call the landlord.</p>
        </div>
      </div>

      {contacts.length > 0 ? (
        <ul className="relative flex flex-col gap-2">
          {contacts.map((c) => (
            <li key={c.label}>
              <a
                href={c.href}
                {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition-colors ${c.primary ? 'bg-white text-navy hover:bg-white/90' : 'bg-white/10 hover:bg-white/15'}`}
              >
                <span className="shrink-0">{c.icon}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold">{c.label}</span>
                  <span className={`truncate text-xs ${c.primary ? 'text-navy/75' : 'text-white/65'}`}>{c.detail}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <Link href="/tenant/maintenance#new" className={`${btn.accent} relative`}>
          <WrenchIcon className="h-[18px] w-[18px]" /> Send us a request
        </Link>
      )}

      <div className="relative flex flex-col gap-1.5 border-t border-white/10 pt-3 text-xs text-white/65">
        {SUPPORT_HOURS && (
          <p className="flex items-center gap-1.5">
            <ClockIcon className="h-3.5 w-3.5" /> {SUPPORT_HOURS}
          </p>
        )}
        <p>
          <b className="text-white">Emergency</b> (no water, power, a broken lock or anything unsafe)? {SUPPORT_PHONE ? 'Call us first, then' : 'Mark it as an emergency when you'}{' '}
          <Link href="/tenant/maintenance#new" className="font-semibold text-sky-line hover:underline">
            send a request
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
