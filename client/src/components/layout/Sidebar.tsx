import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { prefetchDashboard, prefetchOrders } from '../../lib/prefetch.js';
import {
  LayoutGrid,
  Package,
  ShoppingCart,
  Tag,
  Truck,
  Layers,
  TrendingUp,
  Settings,
  Mail,
  Inbox,
  KeyRound,
  CreditCard,
  FileText,
} from 'lucide-react';

export interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

const NAVIGATION_ITEMS = [
  { name: 'Dashboard', path: '/admin', exact: true, icon: LayoutGrid },
  { name: 'CJ Catalog', path: '/admin/products', icon: Package },
  { name: 'SKU Mappings', path: '/admin/catalog', icon: Tag },
  { name: 'Orders', path: '/admin/orders', icon: ShoppingCart },
  { name: 'Freight', path: '/admin/shipping', icon: Truck },
  { name: 'Sourcing', path: '/admin/sourcing', icon: Layers },
  { name: 'Pricing Rules', path: '/admin/pricing', icon: TrendingUp },
  { name: 'Payments', path: '/admin/payments', icon: CreditCard },
  { name: 'Blog', path: '/admin/blog', icon: FileText },
  { name: 'Newsletter', path: '/admin/newsletter', icon: Mail },
  { name: 'Settings', path: '/admin/settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onClose }) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onClose]);

  const navContent = (
    <>
      <nav className="space-y-1 pt-2">
        {NAVIGATION_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              onMouseEnter={() => {
                if (item.path === '/admin') prefetchDashboard();
                if (item.path === '/admin/orders') prefetchOrders({ limit: 20 });
              }}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-primary-tint text-primary border border-primary/20 font-bold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent font-medium'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="pt-4 pb-2 px-2 text-xs text-slate-500 space-y-2 border-t border-slate-200">
        <NavLink
          to="/admin/settings#automation"
          onClick={onClose}
          className="flex items-center gap-2 hover:text-primary transition-colors font-medium text-xs"
        >
          <Inbox className="w-3.5 h-3.5" />
          <span>Hold Buffer Rules</span>
        </NavLink>
        <NavLink
          to="/admin/settings#credentials"
          onClick={onClose}
          className="flex items-center gap-2 hover:text-primary transition-colors font-medium text-xs"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Supplier Credentials</span>
        </NavLink>
        <NavLink
          to="/admin/payments/settings"
          onClick={onClose}
          className="flex items-center gap-2 hover:text-primary transition-colors font-medium text-xs"
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Stripe Keys</span>
        </NavLink>
      </div>
    </>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 top-16 bg-slate-900/40 backdrop-blur-sm z-30 md:hidden animate-backdrop-in"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed left-0 top-16 bottom-0 w-56 bg-white border-r border-slate-200 flex flex-col justify-between p-4 z-30 select-none transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
};
