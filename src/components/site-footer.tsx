import { cacheLife } from 'next/cache';
import Link from 'next/link';
import { RC_NUMBER, SITE_URL } from '@/lib/config';
import { Logo } from './logo';

/** The site's address without the scheme, e.g. skyhaven.ng. */
const WEBSITE = SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');

const COLUMNS = [
  {
    title: 'Renters',
    links: [
      { href: '/homes', label: 'Find a home' },
      { href: '/how-it-works', label: 'How it works' },
      { href: '/trust-and-safety', label: 'Trust & safety' },
      { href: '/tenant', label: 'My rentals' },
    ],
  },
  {
    title: 'Landlords',
    links: [
      { href: '/sign-up?intent=list&next=/landlord/onboarding', label: 'List your property' },
      { href: '/landlords', label: 'Why SkyHaven' },
      { href: '/landlords#policy', label: 'Landlord policy' },
      { href: '/landlord', label: 'Landlord dashboard' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About us' },
      { href: '/about#partners', label: 'Partners' },
      { href: '/trust-and-safety#policy', label: 'Our policy' },
      { href: '/sign-up', label: 'Get started' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-[#0E2A47] text-white">
      <div className="shell grid grid-cols-2 gap-x-6 gap-y-10 pt-16 pb-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 flex flex-col gap-4 md:col-span-1">
          <Link href="/" aria-label="SkyHaven home" className="logo-reversed w-fit">
            <Logo className="h-8 w-auto" />
          </Link>
          <p className="max-w-xs text-[15px] leading-relaxed text-white/70">
            Verified homes and protected rent. Every listing is checked by our team, and rent is held until you move in.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title} className="flex flex-col gap-3 text-[15px]">
            <p className="font-display font-bold">{c.title}</p>
            {c.links.map((l) => (
              <Link key={l.label} href={l.href} className="w-fit text-white/70 transition-colors hover:text-white">
                {l.label}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <div className="shell flex flex-col gap-2 border-t border-white/10 py-6 text-sm text-white/55 md:flex-row md:justify-between md:gap-6">
        <div className="flex flex-col gap-1">
          <p>
            © <Year /> SkyHaven. All rights reserved.
          </p>
          {RC_NUMBER && (
            <p>
              Registered in Nigeria with the Corporate Affairs Commission (CAC) · <span className="font-semibold text-white/75">RC {RC_NUMBER}</span>
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1 md:items-end">
          <a href={SITE_URL} className="w-fit font-semibold text-white/75 transition-colors hover:text-white">
            {WEBSITE}
          </a>
          <p>Made for renters and landlords in Nigeria.</p>
        </div>
      </div>
    </footer>
  );
}

async function Year() {
  'use cache';
  cacheLife('days');
  return <>{new Date().getFullYear()}</>;
}
