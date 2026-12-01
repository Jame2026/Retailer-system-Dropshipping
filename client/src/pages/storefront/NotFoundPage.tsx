import React from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowLeft, ShoppingBag } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-20 bg-[#FAF8F5]">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#E8E2D6] p-8 text-center space-y-4 shadow-sm">
        <span className="inline-block px-3 py-1 rounded-full bg-[#EBF6F2] text-[#14A07B] text-xs font-black">
          404
        </span>
        <h1 className="text-2xl font-black text-[#1F1C18]">Page not found</h1>
        <p className="text-xs sm:text-sm text-[#6B655B]">
          The page you are looking for does not exist or has moved.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-2.5">
          <NavLink
            to="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1F1C18] text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back Home
          </NavLink>
          <NavLink
            to="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#14A07B] hover:bg-[#118A6A] text-white text-xs font-bold"
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Browse Shop
          </NavLink>
        </div>
      </div>
    </main>
  );
};
