import Image from 'next/image';
import { RC_NUMBER } from '@/lib/config';
import { CheckIcon } from '../ui';
import { Reveal, SectionHeading } from './motion';

const MD = {
  name: 'Adeoye Oluwadamilare Elijah',
  role: 'Managing Director',
  // Upscaled and cropped from public/images/oludare.jpg.
  photo: '/images/team/oludare-adeoye.jpg',
};

/** About page: the Managing Director, with his photo in the arch frame used across the site. */
export function Leadership() {
  return (
    <section id="leadership" className="scroll-mt-20 overflow-hidden border-t border-border bg-white py-[clamp(56px,7vw,96px)]">
      <div className="shell grid items-center gap-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20">
        <Reveal className="relative mx-auto w-full max-w-[400px] pb-8">
          {/* A low sun behind the frame, as on the landing page. */}
          <span className="pointer-events-none absolute -top-4 -right-8 h-44 w-44 rounded-full bg-accent/25 blur-2xl" aria-hidden />
          <span className="pointer-events-none absolute -bottom-2 -left-10 h-52 w-52 rounded-full bg-primary-soft blur-2xl" aria-hidden />
          <div className="relative aspect-[4/5] overflow-hidden rounded-[999px_999px_24px_24px] bg-bg shadow-[0_30px_60px_-30px_rgba(14,42,71,0.55)] ring-8 ring-white">
            <Image src={MD.photo} alt={`${MD.name}, ${MD.role} of SkyHaven`} fill sizes="(min-width: 1024px) 400px, 90vw" className="object-cover object-top" />
          </div>
          <div className="absolute bottom-0 left-1/2 w-[88%] -translate-x-1/2 rounded-2xl bg-navy px-5 py-4 text-center text-white shadow-2xl">
            <p className="font-display text-lg leading-tight font-extrabold">{MD.name}</p>
            <p className="mt-0.5 text-sm text-white/70">{MD.role}, SkyHaven</p>
          </div>
        </Reveal>

        <div className="flex flex-col gap-7">
          <SectionHeading eyebrow="Director" title="Meet our Managing Director">
            <p>
              {MD.name} leads SkyHaven and the team behind it: the people who check every landlord and every home, and who hold each tenant’s rent
              until the move-in is done.
            </p>
          </SectionHeading>
          <Reveal delay={0.15}>
            <ul className="flex flex-col gap-3 text-[15px] font-medium text-navy">
              {['Every landlord and every home checked by a person', 'Rent held by SkyHaven until the tenant moves in', 'Built in Nigeria, for renters and landlords here'].map(
                (t) => (
                  <li key={t} className="flex items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                    {t}
                  </li>
                ),
              )}
            </ul>
            {RC_NUMBER && (
              <p className="mt-6 inline-flex flex-wrap gap-x-1 rounded-full border border-border px-3.5 py-1.5 text-sm text-muted">
                <span title="Corporate Affairs Commission">Registered with the CAC ·</span>
                <b className="font-semibold whitespace-nowrap text-navy">RC {RC_NUMBER}</b>
              </p>
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
