import React from 'react';
import { NavLink } from 'react-router-dom';
import { ShieldCheck, ShoppingBag } from 'lucide-react';
import { Logo } from '../common/Logo.js';
import { env, storefrontHref } from '../../config/env.js';

export const AdminAuthHeader: React.FC = () => {
  const isSeparateAdmin = env.VITE_APP_MODE === 'admin';

  return (
    <header className="w-full bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between shadow-sm">
      <NavLink to="/admin" className="flex items-center group">
        <Logo size="md" variant="horizontal" mode="admin" />
      </NavLink>

      <div className="flex items-center gap-3">
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-primary-tint border border-primary/25 text-primary-dark rounded-full text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Staff Portal</span>
        </div>
        {isSeparateAdmin ? (
          <a
            href={storefrontHref('/')}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-primary-dark bg-slate-50 hover:bg-primary-tint px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-primary-dark" />
            <span>Open Storefront</span>
          </a>
        ) : (
          <NavLink
            to="/"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-primary-dark bg-slate-50 hover:bg-primary-tint px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-primary/30 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-primary-dark" />
            <span>Storefront</span>
          </NavLink>
        )}
      </div>
    </header>
  );
};
