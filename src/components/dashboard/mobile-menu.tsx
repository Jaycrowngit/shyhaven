'use client';

import { useRef, type MouseEvent, type ReactNode } from 'react';
import { CloseIcon, MenuIcon } from '../ui';

/**
 * The hamburger button in the phone top bar and the navy drawer it opens: the dashboard's links and sign-out.
 * A modal <dialog>, so focus stays inside, Escape closes it and the page behind can't be clicked.
 * Tapping a link or the dimmed page closes it.
 */
export function MobileMenu({ label, brand, children }: { label: string; brand: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    // The panel fills the dialog, so a click on the dialog itself is a click on the backdrop.
    if (e.target === e.currentTarget || (e.target as Element).closest('a')) close();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="-ml-2 rounded-lg p-2 text-text hover:bg-bg"
      >
        <MenuIcon className="h-6 w-6" />
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        onClick={onClick}
        className="logo-reversed fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(16.5rem,78vw)] max-w-none -translate-x-full bg-navy p-0 text-white transition-[translate,display,overlay] transition-discrete duration-300 ease-out backdrop:bg-navy/50 backdrop:backdrop-blur-[2px] open:translate-x-0 starting:open:-translate-x-full lg:hidden"
      >
        <div className="flex h-full flex-col gap-7 overflow-y-auto px-3 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            {brand}
            <button type="button" onClick={close} aria-label="Close menu" className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white">
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
