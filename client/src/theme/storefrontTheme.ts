import { useLayoutEffect, type FC } from 'react';
import { useLocation } from 'react-router-dom';

export const STOREFRONT_THEME_CLASS = 'theme-store';

const STAFF_PATH_PREFIXES = ['/admin', '/login', '/profile'];

/** Customer pages get the storefront palette; staff pages keep the admin palette. */
export function isStorefrontPath(pathname: string): boolean {
  return !STAFF_PATH_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * The class goes on <html> rather than a layout wrapper so dialogs portalled to <body>
 * pick up the same palette. Layout effect: applied before paint, so no teal flash.
 */
export function useStorefrontTheme(): void {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    document.documentElement.classList.toggle(STOREFRONT_THEME_CLASS, isStorefrontPath(pathname));
  }, [pathname]);
}

export const StorefrontThemeSync: FC = () => {
  useStorefrontTheme();
  return null;
};
