'use client';

import { useSyncExternalStore } from 'react';
import { MenuIcon } from '../ui';
import { SIDEBAR_ID, SIDEBAR_KEY } from './sidebar-state';

const CHANGE = 'sh-sidebar-change';
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE, onChange);
  return () => window.removeEventListener(CHANGE, onChange);
};
/** The sidebar's own `data-collapsed` attribute is the state, so the restore script and this button agree. */
const isCollapsed = () => document.getElementById(SIDEBAR_ID)?.hasAttribute('data-collapsed') ?? false;

/** The hamburger on large screens: folds the sidebar to a strip of icons, and opens it again. */
export function SidebarToggle() {
  const collapsed = useSyncExternalStore(subscribe, isCollapsed, () => false);

  const toggle = () => {
    const sidebar = document.getElementById(SIDEBAR_ID);
    if (!sidebar) return;
    const next = !sidebar.hasAttribute('data-collapsed');
    sidebar.toggleAttribute('data-collapsed', next);
    window.dispatchEvent(new Event(CHANGE));
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? 'collapsed' : 'open');
    } catch {
      // Private mode: it just won't be remembered.
    }
  };

  const label = collapsed ? 'Open the sidebar' : 'Close the sidebar';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-controls={SIDEBAR_ID}
      aria-expanded={!collapsed}
      aria-label={label}
      title={label}
      className="-ml-2 hidden rounded-lg p-2 text-text hover:bg-bg lg:inline-flex"
    >
      <MenuIcon className="h-6 w-6" />
    </button>
  );
}
