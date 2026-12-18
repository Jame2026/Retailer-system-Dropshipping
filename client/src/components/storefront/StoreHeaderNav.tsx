import React from 'react';
import { Link } from 'react-router-dom';
import { StoreShopMenu } from './StoreShopMenu.js';

export interface StoreNavLink {
  label: string;
  path: string;
}

/** A top-level desktop entry: a plain link, or a label that opens a short list. */
export interface StoreNavEntry {
  label: string;
  path?: string;
  children?: StoreNavLink[];
}

export interface StoreHeaderNavProps {
  entries: StoreNavEntry[];
  isLinkActive: (path: string) => boolean;
}

const linkClass = (active: boolean) =>
  `relative whitespace-nowrap py-2 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:text-primary ${
    active ? 'text-primary' : 'text-white hover:text-primary'
  }`;

/** Centred text links over the header; the active page gets a gold underline. */
export const StoreHeaderNav: React.FC<StoreHeaderNavProps> = ({ entries, isLinkActive }) => (
  <nav aria-label="Main navigation" className="hidden md:flex flex-1 items-center justify-center gap-5 lg:gap-9 xl:gap-11">
    {entries.map((entry) => {
      if (entry.children) {
        return (
          <StoreShopMenu
            key={entry.label}
            label={entry.label}
            items={entry.children}
            isLinkActive={isLinkActive}
            linkClass={linkClass}
          />
        );
      }
      const path = entry.path ?? '/';
      const active = isLinkActive(path);
      return (
        <Link key={path} to={path} aria-current={active ? 'page' : undefined} className={linkClass(active)}>
          {entry.label}
          <span
            aria-hidden="true"
            className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-primary transition-opacity ${
              active ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </Link>
      );
    })}
  </nav>
);
