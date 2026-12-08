'use client';

import Form from 'next/form';
import type { CSSProperties } from 'react';
import { CheckIcon } from '../ui';
import { ChecksStat } from './about';
import { PhotoCollage } from './photo-collage';

const HERO_PHOTOS: Parameters<typeof PhotoCollage>[0]['photos'] = [
  { src: '/images/sample/flats-lagos-01.jpg', alt: 'Block of flats with terracotta balconies under a blue sky' },
  { src: '/images/sample/kitchen-01.jpg', alt: 'Modern kitchen with an island' },
  { src: '/images/sample/living-room-01.jpg', alt: 'Bright living room with a large window' },
];

/** Delay for a CSS entrance animation (see `.anim-*` in globals.css). */
const d = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;

/**
 * Entrance animations are CSS, so the hero paints fully before JavaScript loads.
 * Motion only drives the photos' scroll parallax (PhotoCollage), which is an enhancement.
 */
export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-white">
      <SkyBackdrop />
      <div className="shell grid items-center gap-12 pt-10 pb-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-[6vw] lg:pt-14 lg:pb-20">
        <div className="max-w-[640px] 2xl:max-w-[780px]">
          <p className="anim-rise mb-6 text-sm font-semibold text-muted">
            Built for Nigeria · Verified homes · Protected rent
          </p>

          <h1 className="font-display text-[clamp(2.4rem,4.4vw,4.5rem)] leading-[1.04] font-extrabold tracking-[-0.03em] text-navy">
            <span className="block">
              {['Find', 'a', 'verified', 'home.'].map((w, i) => (
                <span key={i} className="anim-rise mr-[0.22em] inline-block" style={d(0.05 + i * 0.07)}>
                  {w}
                </span>
              ))}
            </span>
            <span className="block">
              <span className="anim-rise mr-[0.22em] inline-block" style={d(0.35)}>
                Pay
              </span>
              <span className="anim-rise relative inline-block text-primary" style={d(0.42)}>
                safely.
                <svg viewBox="0 0 220 18" className="absolute -bottom-2 left-0 h-[0.32em] w-full overflow-visible" aria-hidden preserveAspectRatio="none">
                  <path d="M3 13 C 60 3, 150 3, 217 11" pathLength={1} className="anim-draw" style={d(0.9)} fill="none" stroke="#E8962B" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </span>
          </h1>

          <p className="anim-rise mt-6 max-w-[34em] text-[clamp(1rem,1.4vw,1.125rem)] leading-relaxed text-muted" style={d(0.55)}>
            Every listing is checked by our team, and your rent is held until you move in. No fake listings, no inspection fees to agents for houses that don’t exist, no caution fee that never comes back.
          </p>

          <div className="anim-rise" style={d(0.65)}>
            <Form action="/homes" role="search" className="mt-8 flex max-w-[560px] flex-col gap-3 rounded-2xl border border-border bg-white p-2 shadow-[0_20px_50px_-24px_rgba(14,42,71,0.35)] sm:flex-row">
              <label htmlFor="hero-q" className="sr-only">
                Area or city
              </label>
              <input
                id="hero-q"
                name="q"
                placeholder="Try Yaba, Ajah or Kubwa"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-xl px-4 py-3.5 text-base text-navy placeholder:text-[#7D8A9C] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-accent px-6 py-3.5 font-semibold text-navy transition-[background-color,transform] duration-200 hover:scale-[1.03] hover:bg-[var(--sh-accent-hover)] active:scale-[0.97]"
              >
                Search homes
              </button>
            </Form>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[15px] font-medium text-navy">
            {['Every listing checked', 'Rent held until move-in', 'Pay by card, transfer or USSD'].map((t, i) => (
              <li key={t} className="anim-rise flex items-center gap-2" style={d(0.8 + i * 0.1)}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <CheckIcon className="h-3 w-3" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* The same photo arrangement as the About section, with a street view of a home in the arch. */}
        <div className="anim-rise mx-auto w-full max-w-[480px] lg:mr-0" style={d(0.2)}>
          <PhotoCollage photos={HERO_PHOTOS} hero className="h-[380px] sm:h-[460px] xl:h-[520px]">
            <div className="anim-pop absolute bottom-[10%] left-[2%] z-10" style={d(0.9)}>
              <ChecksStat />
            </div>
          </PhotoCollage>
        </div>
      </div>
    </section>
  );
}

/** Soft, slowly drifting sky colours behind the hero. */
function SkyBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-20" aria-hidden>
      <div className="anim-drift absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-[#E7EFFC] blur-3xl" />
      <div className="anim-drift absolute top-1/3 -right-40 h-[440px] w-[440px] rounded-full bg-[#FDF0DF] blur-3xl [animation-direction:reverse] [animation-duration:24s]" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-white" />
    </div>
  );
}
