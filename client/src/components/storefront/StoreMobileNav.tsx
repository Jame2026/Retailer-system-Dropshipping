import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Package, Search, User, X } from 'lucide-react';

export interface StoreNavLink {
  label: string;
  path: string;
}

export interface StoreMobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  navLinks: StoreNavLink[];
  isLinkActive: (path: string) => boolean;
  isAuthenticated: boolean;
  userName?: string;
  onLogout: () => void;
}

export const StoreMobileNav: React.FC<StoreMobileNavProps> = ({
  isOpen,
  onClose,
  searchTerm,
  onSearchChange,
  onSearchSubmit,
  navLinks,
  isLinkActive,
  isAuthenticated,
  userName,
  onLogout,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <nav id="store-mobile-nav" aria-label="Mobile navigation" className="md:hidden bg-white border-b border-slate-200 p-4 space-y-3 shadow-lg animate-fade-in max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain">
      <form
        onSubmit={(e) => {
          onSearchSubmit(e);
          onClose();
        }}
        className="relative mb-2"
      >
        <input
          type="text"
          placeholder="Search products..."
          aria-label="Search products"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 focus:border-primary focus:bg-white rounded-lg py-2 pl-3.5 pr-16 text-sm text-slate-900 focus:outline-none"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-9 top-2.5 text-slate-600 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button type="submit" aria-label="Search" className="absolute right-3 top-2.5 text-primary-dark">
          <Search className="w-4 h-4" />
        </button>
      </form>

      <div className="space-y-1">
        {navLinks.map((link) => {
          const active = isLinkActive(link.path);
          return (
            <Link
              key={link.label}
              to={link.path}
              onClick={onClose}
              className={`block py-2 px-2 rounded-lg text-sm font-medium transition-colors ${
                active ? 'bg-primary-tint text-primary-dark font-semibold' : 'text-slate-700 hover:text-primary-dark hover:bg-slate-50'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>

      <div className="pt-2.5 border-t border-slate-200 space-y-1">
        {isAuthenticated ? (
          <>
            <Link to="/user?tab=orders" onClick={onClose} className="flex items-center gap-2 py-2 px-2 text-sm font-medium text-slate-700 hover:text-primary-dark">
              <Package className="w-4 h-4" /> My Orders
            </Link>
            <Link to="/user?tab=saved" onClick={onClose} className="flex items-center gap-2 py-2 px-2 text-sm font-medium text-slate-700 hover:text-primary-dark">
              <Heart className="w-4 h-4" /> Saved Items
            </Link>
            <Link to="/user?tab=profile" onClick={onClose} className="flex items-center gap-2 py-2 px-2 text-sm font-medium text-slate-700 hover:text-primary-dark">
              <User className="w-4 h-4" /> Account {userName ? `(${userName})` : ''}
            </Link>
            <button
              type="button"
              onClick={() => { onClose(); onLogout(); }}
              className="w-full text-left py-2 px-2 text-sm font-semibold text-rose-600 hover:text-rose-700"
            >
              Sign out
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3 pt-1">
            <Link
              to="/account/login"
              onClick={onClose}
              className="flex-1 text-center py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/account/login?mode=register"
              onClick={onClose}
              className="flex-1 text-center py-2 rounded-lg border border-slate-200 hover:border-primary text-slate-700 hover:text-primary-dark text-xs font-semibold transition-colors"
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};
