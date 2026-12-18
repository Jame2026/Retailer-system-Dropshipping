import React from 'react';
import { Link } from 'react-router-dom';
import { Package, Search, Settings, Tag, Truck } from 'lucide-react';

export interface DashboardFooterProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export const DashboardFooter: React.FC<DashboardFooterProps> = ({
  searchQuery,
  onSearchChange,
}) => {
  return (
    <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-4 pb-2 w-full">
      <div className="w-full md:max-w-md bg-white border border-slate-200 focus-within:border-primary rounded-xl px-3.5 py-2 flex items-center shadow-sm transition-colors">
        <Search className="w-4 h-4 text-slate-400 mr-2.5 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter recent orders by ID, email, or customer..."
          className="w-full bg-transparent border-0 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 shrink-0">
        <Link to="/admin/products" className="flex items-center gap-1.5 hover:text-primary-dark transition-colors">
          <Package className="w-3.5 h-3.5" /> CJ Catalog
        </Link>
        <Link to="/admin/catalog" className="flex items-center gap-1.5 hover:text-primary-dark transition-colors">
          <Tag className="w-3.5 h-3.5" /> SKU Mappings
        </Link>
        <Link to="/admin/shipping" className="flex items-center gap-1.5 hover:text-primary-dark transition-colors">
          <Truck className="w-3.5 h-3.5" /> Freight
        </Link>
        <Link to="/admin/settings" className="flex items-center gap-1.5 hover:text-primary-dark transition-colors">
          <Settings className="w-3.5 h-3.5" /> Settings
        </Link>
      </div>
    </div>
  );
};
