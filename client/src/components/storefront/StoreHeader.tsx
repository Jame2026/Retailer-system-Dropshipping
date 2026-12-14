import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, ShoppingCart, X } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { useSavedProducts } from '../../context/SavedProductsContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { StoreMobileNav } from './StoreMobileNav.js';
import { StoreUserMenu } from './StoreUserMenu.js';
import { PromoBar } from './PromoBar.js';
import { StoreSearchBox } from './StoreSearchBox.js';
import { Logo } from '../common/Logo.js';
import { STORE_NAV_LINKS, isStoreNavLinkActive } from './storeNav.js';

// ── Styles ──
const iconBtn =
  'relative inline-flex items-center justify-center w-11 h-11 rounded-pill text-body-strong hover:bg-primary-tint hover:text-primary-dark transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35';
const badge =
  'absolute top-1 right-1 min-w-[18px] h-[18px] px-1 bg-sale text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white';

/** One row from 0 to 1440: logo, nav, search, then saved / cart / account. */
export const StoreHeader: React.FC = () => {
  const { totalItems, setIsCartOpen } = useCart();
  const { totalSaved } = useSavedProducts();
  const { user, isAuthenticated, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const inlineLinks = STORE_NAV_LINKS.filter((link) => link.inline);
  const isActive = (path: string) => isStoreNavLinkActive(path, location);

  useEffect(() => {
    setSearchTerm(new URLSearchParams(location.search).get('search') || '');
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

  return (
    <>
      <PromoBar />
      <header className="w-full bg-card/95 backdrop-blur border-b border-line sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center gap-1.5 sm:gap-3">
          <NavLink to="/" className="shrink-0" aria-label="Home">
            <Logo
              size="md"
              variant="horizontal"
              mode="storefront"
              className="[&>div:last-child]:hidden lg:[&>div:last-child]:flex"
            />
          </NavLink>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-0.5 shrink-0">
            {inlineLinks.map((link) => {
              const active = isActive(link.path);
              return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  aria-current={active ? 'page' : undefined}
                  className={`px-2.5 py-2 rounded-input text-ds-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 ${
                    active ? 'text-primary-dark font-semibold' : 'text-body hover:text-primary-dark'
                  }`}
                >
                  {link.label}
                </NavLink>
              );
            })}
          </nav>

          <StoreSearchBox
            searchTerm={searchTerm}
            onChange={setSearchTerm}
            onSubmit={handleSearch}
            onClear={clearSearch}
          />

          <div className="flex items-center shrink-0">
            <Link to="/user?tab=saved" aria-label="Saved items" className={`${iconBtn} hidden md:inline-flex`}>
              <Heart className="w-5 h-5" aria-hidden="true" />
              {totalSaved > 0 && <span className={badge}>{totalSaved}</span>}
            </Link>
            <button type="button" onClick={() => setIsCartOpen(true)} aria-label="Cart" className={iconBtn}>
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
              {totalItems > 0 && <span className={badge}>{totalItems}</span>}
            </button>
            <StoreUserMenu />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="store-mobile-nav"
              className={`${iconBtn} lg:hidden`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <StoreMobileNav
            isOpen={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
            navLinks={STORE_NAV_LINKS}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            onSearchSubmit={handleSearch}
            isLinkActive={isActive}
            isAuthenticated={isAuthenticated}
            userName={user?.name}
            onLogout={() => { logout(); navigate('/'); }}
          />
        )}
      </header>
    </>
  );
};
