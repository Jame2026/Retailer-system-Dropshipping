import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import type { StoreNavLink } from './StoreHeaderNav.js';

export interface StoreShopMenuProps {
  label: string;
  items: StoreNavLink[];
  isLinkActive: (path: string) => boolean;
  linkClass: (active: boolean) => string;
}

/** "Shop ▾" on the desktop header: a disclosure button with a short list of links. */
export const StoreShopMenu: React.FC<StoreShopMenuProps> = ({ label, items, isLinkActive, linkClass }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const active = items.some((item) => isLinkActive(item.path));

  useEffect(() => setOpen(false), [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="store-shop-menu"
        className={`${linkClass(active)} inline-flex items-center gap-1.5`}
      >
        {label}
        <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary ${active ? 'opacity-100' : 'opacity-0'}`}
        />
      </button>

      {open && (
        <ul
          id="store-shop-menu"
          className="absolute left-1/2 top-full z-50 mt-3 w-52 -translate-x-1/2 overflow-hidden rounded-2xl border border-white/10 bg-deep/95 py-2 shadow-2xl backdrop-blur"
        >
          {items.map((item) => {
            const itemActive = isLinkActive(item.path);
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  aria-current={itemActive ? 'page' : undefined}
                  className={`block px-4 py-2.5 text-sm transition-colors hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none ${
                    itemActive ? 'text-primary' : 'text-white/85 hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
