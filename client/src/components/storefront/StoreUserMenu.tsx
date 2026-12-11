import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Heart, LogOut, Package, RefreshCw, Shield, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { env } from '../../config/env.js';

export const StoreUserMenu: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isAuthenticated || !user) {
    const from = location.pathname + location.search;
    return (
      <div className="hidden sm:flex items-center gap-2 pl-1">
        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
          <User className="w-4 h-4" />
        </div>
        <div className="text-xs leading-tight">
          <span className="text-xs text-slate-600 block">Welcome!</span>
          <div className="flex items-center gap-1 text-slate-700 font-medium">
            <Link to="/account/login" state={{ from }} className="hover:text-primary-dark">
              Sign in
            </Link>
            <span className="text-slate-300">|</span>
            <Link to="/account/login?mode=register" state={{ from }} className="hover:text-primary-dark">
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={menuRef} className="relative hidden sm:block pl-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="store-user-menu"
        aria-haspopup="menu"
        className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 transition-colors"
      >
        <div className="w-8 h-8 rounded-full bg-primary-tint border border-primary/25 flex items-center justify-center text-primary-dark font-bold text-xs">
          {user.name?.[0]?.toUpperCase() || <User className="w-4 h-4" />}
        </div>
        <div className="text-left leading-tight hidden lg:block">
          <span className="text-xs text-slate-600 block">Account</span>
          <span className="text-xs font-semibold text-slate-800">{user.name?.split(' ')[0] || 'Shopper'}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-600 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id="store-user-menu" role="menu" className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50 animate-fade-in">
          <div className="px-3.5 py-2 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-900 truncate">{user.name || 'Account'}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <Link role="menuitem" to="/user?tab=orders" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-primary-tint hover:text-primary-dark">
            <Package className="w-3.5 h-3.5" /> My Orders
          </Link>
          <Link role="menuitem" to="/user?tab=saved" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-primary-tint hover:text-primary-dark">
            <Heart className="w-3.5 h-3.5" /> Saved Items
          </Link>
          <Link role="menuitem" to="/user?tab=buy-again" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-primary-tint hover:text-primary-dark">
            <RefreshCw className="w-3.5 h-3.5" /> Buy Again
          </Link>
          <Link role="menuitem" to="/user?tab=profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 hover:bg-primary-tint hover:text-primary-dark">
            <User className="w-3.5 h-3.5" /> Account Settings
          </Link>
          {env.VITE_APP_MODE === 'all' && user.role !== 'customer' && (
            <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-primary-dark hover:bg-primary-tint">
              <Shield className="w-3.5 h-3.5" /> Admin Portal
            </Link>
          )}
          <div className="my-1 border-t border-slate-100" />
          <button
            role="menuitem"
            type="button"
            onClick={() => { setOpen(false); logout(); navigate('/'); }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      )}
    </div>
  );
};
