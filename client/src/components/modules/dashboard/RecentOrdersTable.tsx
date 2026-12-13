import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, RotateCcw, Plus, Search } from 'lucide-react';
import { DashboardRow } from './dashboard.types.js';

export interface RecentOrdersTableProps {
  rows: DashboardRow[];
  onActionClick: (row: DashboardRow) => void;
  onSimulateOrder?: () => void;
  isSimulating?: boolean;
  actionLoadingId?: string | null;
  activeFilterLabel?: string;
  onClearFilter?: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

const STATUS_BADGE: Record<DashboardRow['status'], string> = {
  Shipped: 'bg-primary text-white',
  Processing: 'bg-emerald-700 text-white',
  Hold: 'bg-amber-600 text-white',
  Cancelled: 'bg-slate-600 text-white',
  Failed: 'bg-rose-600 text-white',
  Issue: 'bg-orange-600 text-white',
};

export const RecentOrdersTable: React.FC<RecentOrdersTableProps> = ({
  rows,
  onActionClick,
  onSimulateOrder,
  isSimulating = false,
  actionLoadingId,
  activeFilterLabel,
  onClearFilter,
  searchQuery = '',
  onSearchChange,
}) => {
  const [sortAsc, setSortAsc] = useState(false);

  const sortedRows = [...rows].sort((a, b) =>
    sortAsc
      ? a.orderNumber.localeCompare(b.orderNumber, undefined, { numeric: true })
      : b.orderNumber.localeCompare(a.orderNumber, undefined, { numeric: true })
  );
  const visibleRows = sortedRows.slice(0, 8);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm h-full flex flex-col justify-between">
      <div>
        <div className="flex flex-col gap-3 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">Recent Orders</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono font-semibold">
              {visibleRows.length}{rows.length > visibleRows.length ? ` of ${rows.length}` : ' shown'}
            </span>
            {activeFilterLabel && onClearFilter && (
              <button
                type="button"
                onClick={onClearFilter}
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-tint text-primary border border-primary/25 hover:bg-primary hover:text-white transition-colors"
              >
                {activeFilterLabel} ×
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Link to="/admin/orders" className="text-xs font-semibold text-slate-500 hover:text-primary transition-colors">
              View all →
            </Link>
            {onSimulateOrder && (
              <button
                type="button"
                onClick={onSimulateOrder}
                disabled={isSimulating}
                className="text-xs font-semibold text-primary hover:text-white bg-primary-tint hover:bg-primary border border-primary/25 px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="Inject a simulated store order to test automated dropship dispatch"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isSimulating ? 'Adding...' : 'Simulate Order'}</span>
              </button>
            )}
          </div>
          </div>
          {onSearchChange && (
            <label className="relative block w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
              <input type="search" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search orders or customers" aria-label="Search recent orders" className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-700 placeholder:text-slate-400 outline-none transition focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/10" />
            </label>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold text-slate-600">
                <th onClick={() => setSortAsc(!sortAsc)} className="py-2.5 pr-2 cursor-pointer select-none group">
                  <span className="inline-flex items-center gap-1">
                    Order <ArrowUpDown className="w-3 h-3 text-slate-400 group-hover:text-slate-800" />
                  </span>
                </th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-2">Region</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Total</th>
                <th className="py-2.5 pl-3 pr-1 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    No orders match your current filters.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pr-2 font-semibold text-xs font-mono">
                      <Link to={`/admin/orders/${row.id}`} className="text-primary hover:underline">
                        {row.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 text-sm">
                      <Link to={`/admin/orders/${row.id}`} className="hover:text-primary transition-colors">
                        {row.customer}
                      </Link>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-primary-tint border border-primary/20 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">
                          {row.initials}
                        </span>
                        <span className="text-xs text-slate-500 font-medium">{row.countryCode}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[row.status]}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-900 text-xs font-mono">{row.total}</td>
                    <td className="py-3 pl-3 pr-1 text-right">
                      <button
                        type="button"
                        onClick={() => onActionClick(row)}
                        disabled={actionLoadingId === row.id}
                        className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 bg-white hover:border-primary hover:text-primary text-slate-700 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {actionLoadingId === row.id && <RotateCcw className="w-3 h-3 animate-spin mr-1" />}
                        <span>{actionLoadingId === row.id ? 'Updating...' : row.action}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
