import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, ShoppingBag } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-20 bg-surface">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-5 shadow-sm">
        <span className="inline-block px-3 py-1 rounded-full bg-primary-tint border border-primary/20 text-primary-dark text-xs font-bold">
          404 · Not Found
        </span>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            The page you are looking for does not exist or has moved.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex rounded-lg border border-slate-200 overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products instead..."
            aria-label="Search products"
            className="flex-1 px-3 py-2 text-xs text-slate-900 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search shop"
            className="px-3.5 bg-primary hover:bg-primary-hover text-on-primary transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        <div className="flex flex-wrap justify-center gap-2.5">
          <NavLink
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:border-primary text-slate-700 hover:text-primary-dark text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back Home
          </NavLink>
          <NavLink
            to="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Browse Shop
          </NavLink>
        </div>
      </div>
    </main>
  );
};
