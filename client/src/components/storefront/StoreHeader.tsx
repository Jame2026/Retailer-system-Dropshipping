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
    <header className="w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <NavLink to="/" className="shrink-0">
          <Logo size="md" variant="horizontal" mode="storefront" />
        </NavLink>

        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-2xl">
          <div className="flex w-full rounded-lg border border-slate-200 overflow-hidden focus-within:border-[#0E8478] focus-within:ring-2 focus-within:ring-[#0E8478]/30 bg-white transition-colors">
            <input
              type="text"
              placeholder="Search products, categories, and more..."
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
              className="px-4 bg-[#0E8478] hover:bg-[#0a6b61] text-white flex items-center justify-center transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Shopping cart" title="Shopping cart"
            className="relative p-2 text-slate-600 hover:text-[#0a6b61] rounded-full border border-slate-200 hover:border-[#0E8478] transition-colors"
          >
            <ShoppingCart className="w-4 h-4" />
            {totalItems > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#0E8478] text-white text-xs font-bold rounded-full flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </button>

          <Link
            to="/user?tab=saved"
            aria-label="Saved items" title="Saved items"
            className="relative p-2 text-slate-600 hover:text-[#0a6b61] rounded-full border border-slate-200 hover:border-[#0E8478] transition-colors"
          >
            <Heart className="w-4 h-4" />
            {totalSaved > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#0E8478] text-white text-xs font-bold rounded-full flex items-center justify-center">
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
            className="md:hidden p-2 text-slate-600 hover:text-[#0a6b61] rounded-lg hover:bg-slate-100 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <form onSubmit={handleSearch} className="md:hidden max-w-7xl mx-auto px-4 pb-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:bg-white focus-within:border-[#0E8478] focus-within:ring-2 focus-within:ring-[#0E8478]/10 transition-colors">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search products..."
            aria-label="Search products"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-w-0 flex-1 py-2.5 bg-transparent text-sm text-slate-900 placeholder-slate-500 focus:outline-none"
          />
          <button type="submit" aria-label="Submit product search" className="p-2 -mr-2 rounded-lg text-[#0a6b61] hover:bg-[#f0faf9] focus:outline-none">
            <Search className="w-4 h-4" />
          </button>
        </div>
      </form>

      <nav className="hidden md:block border-t border-slate-100/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-7 py-3">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={() =>
                `text-sm font-medium transition-colors ${
                  isLinkActive(link.path) ? 'text-[#0a6b61] font-semibold' : 'text-slate-600 hover:text-[#0a6b61]'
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
          isLinkActive={isLinkActive}
          isAuthenticated={isAuthenticated}
          userName={user?.name}
          onLogout={() => { logout(); navigate('/'); }}
        />
      )}
    </header>
  );
};
