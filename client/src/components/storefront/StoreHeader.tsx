import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Grid2x2, Heart, Menu, Search, ShoppingCart, X } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { useStorefrontMeta } from '../../hooks/useStorefrontMeta.js';
import { FREE_SHIPPING_THRESHOLD } from '../../utils/storeOrders.js';
import { StoreMobileNav } from './StoreMobileNav.js';
import { StoreUserMenu } from './StoreUserMenu.js';
import { PromoBar } from './PromoBar.js';
import { Logo } from '../common/Logo.js';

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Shop All', path: '/shop' },
  { label: 'New Arrivals', path: '/shop?sortBy=newest' },
  { label: 'Trending', path: '/shop?tag=Trending' },
  { label: 'Popular', path: '/shop?tag=Popular' },
  { label: 'My Orders', path: '/user?tab=orders' },
];

const iconBtn =
  'relative inline-flex items-center justify-center w-10 h-10 rounded-full text-slate-700 hover:bg-primary-tint hover:text-primary-dark transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
const badge =
  'absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-secondary text-secondary-content text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white';

export const StoreHeader: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { totalSaved } = useSavedProducts();
  const { user, isAuthenticated, logout } = useAuth();
  const { data: storeMeta } = useStorefrontMeta();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const categories = (storeMeta?.categories || []).filter((c) => !!c.id);

  useEffect(() => {
    setSearchTerm(new URLSearchParams(location.search).get('search') || '');
  }, [location.search]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const clearSearch = () => {
    setSearchTerm('');
    if (location.pathname === '/shop') {
      const next = new URLSearchParams(location.search);
      next.delete('search');
      const qs = next.toString();
      navigate(qs ? `/shop?${qs}` : '/shop');
    }
  };
  const isLinkActive = (path: string) => {
    const params = new URLSearchParams(location.search);
    if (path === '/') return location.pathname === '/';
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

  const closeDropdown = () => (document.activeElement as HTMLElement | null)?.blur();

  return (
    <>
      <PromoBar />
      <header className="w-full bg-white/95 backdrop-blur border-b border-base-300 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center gap-3 lg:gap-5">
          <NavLink to="/" className="shrink-0" aria-label="Home">
            <Logo size="md" variant="horizontal" mode="storefront" />
          </NavLink>

          <div className="dropdown hidden lg:block">
            <div tabIndex={0} role="button" className="btn btn-primary btn-sm h-10 min-h-10 rounded-full px-4 gap-2 shadow-sm">
              <Grid2x2 className="w-4 h-4" aria-hidden="true" /> Categories <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </div>
            <ul tabIndex={0} onClick={closeDropdown} className="dropdown-content menu bg-white rounded-box z-50 mt-2 w-64 p-2 shadow-card-hover border border-base-300 max-h-[70vh] flex-nowrap overflow-y-auto">
              <li><Link to="/shop" className="font-semibold">All products</Link></li>
              {categories.map((c) => (
                <li key={c.id}><Link to={`/shop?category=${encodeURIComponent(c.id as string)}`}>{c.name}</Link></li>
              ))}
              {categories.length === 0 && <li className="disabled"><span>Loading categories…</span></li>}
            </ul>
          </div>
          <form onSubmit={handleSearch} role="search" className="hidden md:flex flex-1 max-w-2xl">
            <div className="flex w-full items-center rounded-full bg-base-200 border border-transparent focus-within:bg-white focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15 transition-all pl-4 pr-1 h-11">
              <Search className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <input
                type="text"
                placeholder="Search for products, brands and more…"
                aria-label="Search products"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1 bg-transparent py-2 px-3 text-sm text-slate-900 placeholder-slate-500 focus:outline-none"
              />
              {searchTerm && (
                <button type="button" onClick={clearSearch} aria-label="Clear search" className="p-1.5 text-slate-500 hover:text-slate-800">
                  <X className="w-4 h-4" />
                </button>
              )}
              <button type="submit" aria-label="Search" className="btn btn-primary btn-sm h-9 min-h-9 rounded-full px-5">
                Search
              </button>
            </div>
          </form>

          <div className="flex items-center gap-1 shrink-0 ml-auto md:ml-0">
            <Link to="/user?tab=saved" aria-label="Saved items" className={iconBtn}>
              <Heart className="w-5 h-5" />
              {totalSaved > 0 && <span className={badge}>{totalSaved}</span>}
            </Link>
            <button type="button" onClick={() => setIsCartOpen(true)} aria-label="Cart" className={iconBtn}>
              <ShoppingCart className="w-5 h-5" />
              {totalItems > 0 && <span className={badge}>{totalItems}</span>}
            </button>
            <StoreUserMenu />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="store-mobile-nav"
              className={`${iconBtn} md:hidden`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        <nav aria-label="Primary" className="hidden md:block border-t border-base-300/70 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-6">
            <div className="flex items-center gap-1">
              {NAV_LINKS.map((link) => {
                const active = isLinkActive(link.path);
                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    aria-current={active ? 'page' : undefined}
                    className={`relative px-3 py-2.5 text-[13px] font-medium transition-colors after:absolute after:left-3 after:right-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary after:transition-transform after:origin-left ${
                      active ? 'text-primary-dark font-semibold after:scale-x-100' : 'text-slate-600 hover:text-primary-dark after:scale-x-0 hover:after:scale-x-100'
                    }`}
                  >
                    {link.label}
                  </NavLink>
                );
              })}
            </div>
            <p className="hidden lg:block text-xs text-slate-600">
              Free shipping on orders over <span className="font-bold text-primary-dark">${FREE_SHIPPING_THRESHOLD}</span>
            </p>
          </div>
        </nav>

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
    </>
  );
};