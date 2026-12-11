import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingCart, X } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { StoreMobileNav } from './StoreMobileNav.js';
import { StoreUserMenu } from './StoreUserMenu.js';
import { Logo } from '../common/Logo.js';

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Shop All', path: '/shop' },
  { label: 'New Arrivals', path: '/shop?sortBy=newest' },
  { label: 'Trending', path: '/shop?tag=Trending' },
  { label: 'Popular', path: '/shop?tag=Popular' },
  { label: 'My Orders', path: '/user?tab=orders' },
];

export const StoreHeader: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { totalSaved } = useSavedProducts();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearchTerm(params.get('search') || '');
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
    if (path.startsWith('/user')) {
      const tab = params.get('tab');
      return location.pathname === '/user' && tab === 'orders';
    }
    if (path === '/shop?sortBy=newest') return location.pathname === '/shop' && params.get('sortBy') === 'newest';
    if (path === '/shop?tag=Trending') return location.pathname === '/shop' && params.get('tag') === 'Trending';
    if (path === '/shop?tag=Popular') return location.pathname === '/shop' && params.get('tag') === 'Popular';
    if (path === '/shop') {
      const hasSpecialFilter = params.get('sortBy') === 'newest' || params.get('tag') === 'Trending' || params.get('tag') === 'Popular';
      return (location.pathname === '/shop' && !hasSpecialFilter) || location.pathname.startsWith('/shop/');
    }
    return location.pathname === path;
  };

  return (
    <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <NavLink to="/" className="shrink-0">
          <Logo size="md" variant="horizontal" mode="storefront" />
        </NavLink>

        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl">
          <div className="flex w-full rounded-lg border border-slate-200 overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30 bg-white transition-colors">
            <input
              type="text"
              placeholder="Search electronics, apparel, accessories..."
              aria-label="Search products"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 py-2 px-3.5 text-sm text-slate-900 placeholder-slate-500 focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="px-2 text-slate-600 hover:text-slate-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search"
              className="px-4 bg-primary hover:bg-primary-dark text-white flex items-center justify-center transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Cart"
            className="relative p-2 text-slate-600 hover:text-primary-dark rounded-full border border-slate-200 hover:border-primary transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            {totalItems > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>

          <Link
            to="/user?tab=saved"
            aria-label="Saved items"
            className="relative p-2 text-slate-600 hover:text-primary-dark rounded-full border border-slate-200 hover:border-primary transition-colors"
          >
            <Heart className="w-4 h-4" />
            {totalSaved > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                {totalSaved}
              </span>
            )}
          </Link>

          <StoreUserMenu />

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="store-mobile-nav"
            className="md:hidden p-2 text-slate-600 hover:text-primary-dark rounded-lg hover:bg-slate-100 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <nav className="hidden md:block border-t border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-6 py-2.5">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={() =>
                `text-xs font-medium transition-colors ${
                  isLinkActive(link.path) ? 'text-primary-dark font-semibold' : 'text-slate-600 hover:text-primary-dark'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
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
  );
};
