'use client';

import { motion, useScroll, useTransform } from 'motion/react';
import Image from 'next/image';
import { useRef, type ReactNode } from 'react';

type CollagePhoto = { src: string; alt: string };

/**
 * Three home photos drifting at different speeds as the page scrolls: a tall arch on the left, two rounded
 * rectangles on the right. Used by the landing hero and the About section. `children` sit on top (a stat card).
 */
export function PhotoCollage({
  photos,
  hero = false,
  className = '',
  children,
}: {
  photos: [CollagePhoto, CollagePhoto, CollagePhoto];
  /** At the top of the page: load the photos first, and start the drift from where the page opens. */
  hero?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: hero ? ['start start', 'end start'] : ['start end', 'end start'] });
  const yA = useTransform(scrollYProgress, [0, 1], hero ? [0, -60] : [60, -60]);
  const yB = useTransform(scrollYProgress, [0, 1], hero ? [0, 50] : [-30, 50]);
  const yC = useTransform(scrollYProgress, [0, 1], hero ? [0, -40] : [90, -30]);
  const [arch, top, bottom] = photos;

  return (
    <div ref={ref} className={`relative ${className}`}>
      <motion.div style={{ y: yA }} className="absolute top-0 left-0 h-[62%] w-[62%] overflow-hidden rounded-[999px_999px_20px_20px] shadow-xl">
        <Image src={arch.src} alt={arch.alt} fill priority={hero} sizes="(min-width: 1024px) 340px, 60vw" className="object-cover" />
      </motion.div>
      <motion.div style={{ y: yB }} className="absolute top-[8%] right-0 h-[44%] w-[42%] overflow-hidden rounded-[20px] shadow-xl">
        <Image src={top.src} alt={top.alt} fill priority={hero} sizes="(min-width: 1024px) 240px, 40vw" className="object-cover" />
      </motion.div>
      <motion.div style={{ y: yC }} className="absolute right-[6%] bottom-0 h-[46%] w-[54%] overflow-hidden rounded-[20px] shadow-xl">
        <Image src={bottom.src} alt={bottom.alt} fill sizes="(min-width: 1024px) 300px, 54vw" className="object-cover" />
      </motion.div>
      {children}
    </div>
  );
}
