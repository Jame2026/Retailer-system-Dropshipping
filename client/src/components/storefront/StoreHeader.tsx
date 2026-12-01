import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { Search, ShoppingBag, Heart, User, Menu, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { StoreMobileNav } from './StoreMobileNav.js';
import { Logo } from '../common/Logo.js';
import { env } from '../../config/env.js';

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Shop All', path: '/shop' },
  { label: 'New Arrivals', path: '/shop?sortBy=newest' },
  { label: 'Trending', path: '/shop?tag=Trending' },
  { label: 'My Orders', path: '/user' },
];

export const StoreHeader: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { totalSaved } = useSavedProducts();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) navigate(`/shop?search=${encodeURIComponent(searchTerm.trim())}`);
  };

  const isLinkActive = (path: string) => {
    const current = location.pathname + location.search;
    return path === '/' ? location.pathname === '/' && !location.search : current.toLowerCase() === path.toLowerCase();
  };

  return (
    <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-40">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">

        <NavLink to="/" className="shrink-0">
          <Logo size="lg" variant="horizontal" mode="storefront" />
        </NavLink>

        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-lg relative">
          <input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2 pl-4 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0E8478] transition-colors"
          />
          <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0E8478] transition-colors">
            <Search className="w-4 h-4" />
          </button>
        </form>

        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated && user ? (
            <>
              <Link
                to={user.role === 'customer' ? '/user' : '/profile'}
                className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition-colors"
              >
                <div className="p-1.5 rounded-lg bg-slate-100"><User className="w-4 h-4" /></div>
                <span className="hidden lg:block font-medium">{user.name?.split(' ')[0] || 'Account'}</span>
              </Link>
              {env.VITE_APP_MODE === 'all' && user.role !== 'customer' && (
                <Link to="/admin" className="hidden md:inline-flex text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors">
                  Admin
                </Link>
              )}
              <button onClick={() => { logout(); navigate('/'); }} className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg transition-colors" title="Sign out">
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <Link
              to="/account/login"
              state={{ from: location.pathname + location.search }}
              className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 px-3 py-2 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors"
            >
              <User className="w-3.5 h-3.5" /> Sign In
            </Link>
          )}

          <Link to="/user" className="relative p-2 text-slate-500 hover:text-[#0E8478] rounded-lg transition-colors" title="Saved">
            <Heart className="w-5 h-5" />
            {totalSaved > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-[#0E8478] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {totalSaved}
              </span>
            )}
          </Link>

          <button
            onClick={() => setIsCartOpen(true)}
            className="relative flex items-center gap-1.5 px-3 py-2 bg-[#0E8478] hover:bg-[#0a6b61] text-white rounded-lg transition-colors text-xs font-semibold"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            {totalItems > 0 && (
              <span className="px-1.5 py-0.5 bg-white text-[#0E8478] text-[10px] font-bold rounded-full leading-none">
                {totalItems}
              </span>
            )}
          </button>

          <button onClick={() => setMobileMenuOpen(true)} className="md:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100">
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      <nav className="hidden md:block border-t border-slate-100 bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 flex items-center gap-6 py-2">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={() =>
                `text-xs font-medium transition-colors py-1 ${
                  isLinkActive(link.path)
                    ? 'text-[#0E8478] font-semibold border-b-2 border-[#0E8478]'
                    : 'text-slate-500 hover:text-slate-900'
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
