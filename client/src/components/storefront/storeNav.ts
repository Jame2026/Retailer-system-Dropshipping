export interface StoreNavEntry {
  label: string;
  path: string;
  /** Shown inline in the header row on large screens. */
  inline?: boolean;
}

export const STORE_NAV_LINKS: StoreNavEntry[] = [
  { label: 'Home', path: '/' },
  { label: 'Shop All', path: '/shop', inline: true },
  { label: 'New Arrivals', path: '/shop?sortBy=newest', inline: true },
  { label: 'Trending', path: '/shop?tag=Trending', inline: true },
  { label: 'Popular', path: '/shop?tag=Popular', inline: true },
  { label: 'My Orders', path: '/user?tab=orders' },
];

export const isStoreNavLinkActive = (path: string, location: { pathname: string; search: string }) => {
  const params = new URLSearchParams(location.search);
  if (path === '/') return location.pathname === '/';
  if (path.startsWith('/user')) return location.pathname === '/user' && params.get('tab') === 'orders';
  if (path === '/shop?sortBy=newest') return location.pathname === '/shop' && params.get('sortBy') === 'newest';
  if (path === '/shop?tag=Trending') return location.pathname === '/shop' && params.get('tag') === 'Trending';
  if (path === '/shop?tag=Popular') return location.pathname === '/shop' && params.get('tag') === 'Popular';
  if (path === '/shop') {
    const special =
      params.get('sortBy') === 'newest' || params.get('tag') === 'Trending' || params.get('tag') === 'Popular';
    return (location.pathname === '/shop' && !special) || location.pathname.startsWith('/shop/');
  }
  return location.pathname === path;
};
