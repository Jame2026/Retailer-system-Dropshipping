import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Package, User, X } from 'lucide-react';

export interface StoreNavLink {
  label: string;
  path: string;
}

export interface StoreMobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  navLinks: StoreNavLink[];
  isLinkActive: (path: string) => boolean;
  isAuthenticated: boolean;
  userName?: string;
  onLogout: () => void;
}

export const StoreMobileNav: React.FC<StoreMobileNavProps> = ({
  isOpen,
  onClose,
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
    <div className="md:hidden bg-white border-b border-slate-200 p-4 space-y-3 shadow-lg animate-fade-in">
<div className="space-y-1">
        {navLinks.map((link) => {
          const active = isLinkActive(link.path);
          return (
            <Link
              key={link.label}
              to={link.path}
              onClick={onClose}
              className={`block py-2 px-2 rounded-lg text-sm font-medium transition-colors ${
                active ? 'bg-[#f0faf9] text-[#0a6b61] font-semibold' : 'text-slate-700 hover:text-[#0a6b61] hover:bg-slate-50'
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
            <Link to="/user?tab=orders" onClick={onClose} className="flex items-center gap-2 py-2 px-2 text-sm font-medium text-slate-700 hover:text-[#0a6b61]">
              <Package className="w-4 h-4" /> My Orders
            </Link>
            <Link to="/user?tab=saved" onClick={onClose} className="flex items-center gap-2 py-2 px-2 text-sm font-medium text-slate-700 hover:text-[#0a6b61]">
              <Heart className="w-4 h-4" /> Saved Items
            </Link>
            <Link to="/user?tab=profile" onClick={onClose} className="flex items-center gap-2 py-2 px-2 text-sm font-medium text-slate-700 hover:text-[#0a6b61]">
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
              className="flex-1 text-center py-2 rounded-lg bg-[#0E8478] hover:bg-[#0a6b61] text-white text-xs font-semibold transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/account/login?mode=register"
              onClick={onClose}
              className="flex-1 text-center py-2 rounded-lg border border-slate-200 hover:border-[#0E8478] text-slate-700 hover:text-[#0a6b61] text-xs font-semibold transition-colors"
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
