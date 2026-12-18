import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search, ShoppingCart, X } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { StoreMobileNav } from './StoreMobileNav.js';
import { StoreUserMenu } from './StoreUserMenu.js';
import { StoreHeaderNav, type StoreNavEntry } from './StoreHeaderNav.js';
import { StoreHeaderSearch } from './StoreHeaderSearch.js';
import { Logo } from '../common/Logo.js';

/** Flat list for the mobile menu. */
const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Shop All', path: '/shop' },
  { label: 'New Arrivals', path: '/shop?sortBy=newest' },
  { label: 'Trending', path: '/shop?tag=Trending' },
  { label: 'Popular', path: '/shop?tag=Popular' },
  { label: 'Blog', path: '/blog' },
  { label: 'About Us', path: '/about' },
  { label: 'My Orders', path: '/user?tab=orders' },
];

/** Desktop: few words, like the reference. Orders live in the account menu, mobile menu and footer. */
const DESKTOP_NAV: StoreNavEntry[] = [
  { label: 'Home', path: '/' },
  {
    label: 'Shop',
    children: [
      { label: 'All products', path: '/shop' },
      { label: 'New arrivals', path: '/shop?sortBy=newest' },
      { label: 'Popular', path: '/shop?tag=Popular' },
    ],
  },
  { label: 'Trending', path: '/shop?tag=Trending' },
  { label: 'Blog', path: '/blog' },
  { label: 'About Us', path: '/about' },
];

/** Pages whose first section is dark, so the header can float over it. */
const OVERLAY_PATHS = new Set(['/']);
const SCROLL_SOLID_AT = 24;

const ICON_BUTTON =
  'relative inline-flex rounded-full p-2 text-white transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
const ICON_SIZE = 'h-6 w-6';
const ICON_STROKE = 1.5;

export const StoreHeader: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const overlay = OVERLAY_PATHS.has(location.pathname);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearchTerm(params.get('search') || '');
  }, [location.search]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > SCROLL_SOLID_AT);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overlay]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const isLinkActive = (path: string) => {
    const params = new URLSearchParams(location.search);
    if (path === '/') return location.pathname === '/';
    if (path === '/blog') return location.pathname === '/blog' || location.pathname.startsWith('/blog/');
    if (path.startsWith('/user')) return location.pathname === '/user' && params.get('tab') === 'orders';
    if (path === '/shop?sortBy=newest') return location.pathname === '/shop' && params.get('sortBy') === 'newest';
    if (path === '/shop?tag=Trending') return location.pathname === '/shop' && params.get('tag') === 'Trending';
    if (path === '/shop?tag=Popular') return location.pathname === '/shop' && params.get('tag') === 'Popular';
    if (path === '/shop') {
      const special = params.get('sortBy') === 'newest' || params.get('tag') === 'Trending' || params.get('tag') === 'Popular';
      return (location.pathname === '/shop' && !special) || location.pathname.startsWith('/shop/');
    }
    return location.pathname === path;
  };

  // Transparent only while it floats over the dark hero with nothing open under it.
  const transparent = overlay && !scrolled && !searchOpen && !mobileMenuOpen;
  const position = overlay ? 'fixed inset-x-0 top-0' : 'sticky top-0';
  const surface = transparent
    ? 'border-transparent bg-transparent'
    : 'border-white/10 bg-deep/[0.97] shadow-lg shadow-black/25 backdrop-blur';

  return (
    <header className={`${position} z-40 w-full border-b text-white transition-[background-color,border-color,box-shadow] duration-300 ${surface}`}>
      <div className="mx-auto flex h-[72px] max-w-[1920px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-10 2xl:px-14">
        <Link to="/" className="shrink-0" aria-label="Hao Haang home">
          <Logo size="md" variant="horizontal" mode="storefront" inverted />
        </Link>

        <StoreHeaderNav entries={DESKTOP_NAV} isLinkActive={isLinkActive} />

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((open) => !open)}
            aria-label={searchOpen ? 'Close search' : 'Search products'}
            aria-expanded={searchOpen}
            aria-controls="store-header-search"
            className={`hidden md:inline-flex ${ICON_BUTTON}`}
          >
            <Search className={ICON_SIZE} strokeWidth={ICON_STROKE} />
          </button>

          <StoreUserMenu />

          <button type="button" onClick={() => setIsCartOpen(true)} aria-label={`Cart (${totalItems} items)`} className={ICON_BUTTON}>
            <ShoppingCart className={ICON_SIZE} strokeWidth={ICON_STROKE} />
            {/* Always shown, like the reference, so the cart reads as a cart even when empty. */}
            <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white">
              {totalItems > 99 ? '99+' : totalItems}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="store-mobile-nav"
            className={`md:hidden ${ICON_BUTTON}`}
          >
            {mobileMenuOpen ? <X className={ICON_SIZE} strokeWidth={ICON_STROKE} /> : <Menu className={ICON_SIZE} strokeWidth={ICON_STROKE} />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <StoreHeaderSearch searchTerm={searchTerm} onSearchChange={setSearchTerm} onSubmit={handleSearch} onClose={closeSearch} />
      )}

      {mobileMenuOpen && (
        <StoreMobileNav
          isOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          navLinks={NAV_LINKS}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          onSearchSubmit={handleSearch}
          isLinkActive={isLinkActive}
          isAuthenticated={isAuthenticated}
          userName={user?.name}
          onLogout={() => { logout(); navigate('/'); }}
        />
      )}
    </header>
  );
};
