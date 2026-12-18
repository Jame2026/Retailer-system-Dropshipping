import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { formatCents } from '../../../utils/formatCurrency.js';
import { formatDate } from '../../../utils/formatDate.js';
import type { PaymentRow } from '../../../types/payments.types.js';

export interface PaymentsTableProps {
  rows: PaymentRow[];
}

const STATUS_STYLES: Record<string, string> = {
  paid: 'bg-primary-tint text-primary-dark border-primary/25',
  pending: 'bg-slate-50 text-slate-600 border-slate-200',
  refunded: 'bg-violet-50 text-violet-700 border-violet-200',
  partially_refunded: 'bg-violet-50 text-violet-700 border-violet-200',
  mismatch: 'bg-rose-50 text-rose-700 border-rose-200',
};

/** The payments list (DS-37). Amounts arrive as integer cents and are only formatted here. */
export const PaymentsTable: React.FC<PaymentsTableProps> = ({ rows }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
          <th className="py-2.5 pr-4 font-semibold">Order</th>
          <th className="py-2.5 pr-4 font-semibold">Customer</th>
          <th className="py-2.5 pr-4 font-semibold text-right">Amount</th>
          <th className="py-2.5 pr-4 font-semibold text-right">Refunded</th>
          <th className="py-2.5 pr-4 font-semibold">Status</th>
          <th className="py-2.5 pr-4 font-semibold">Created</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/70 transition-colors">
            <td className="py-2.5 pr-4">
              <Link to={`/admin/payments/${row.id}`} className="font-semibold text-primary-dark hover:underline">
                {row.orderNumber}
              </Link>
              {row.disputeStatus && (
                <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-bold text-rose-700">
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" /> disputed
                </span>
              )}
            </td>
            <td className="py-2.5 pr-4 text-slate-600 truncate max-w-[14rem]">{row.customerEmail}</td>
            <td className="py-2.5 pr-4 text-right font-medium tabular-nums">
              {formatCents(row.amountCents, row.currency)}
            </td>
            <td className="py-2.5 pr-4 text-right tabular-nums text-slate-500">
              {row.refundedCents > 0 ? formatCents(row.refundedCents, row.currency) : '—'}
            </td>
            <td className="py-2.5 pr-4">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                STATUS_STYLES[row.financialStatus] ?? 'bg-slate-50 text-slate-600 border-slate-200'
              }`}>
                {row.financialStatus}
              </span>
            </td>
            <td className="py-2.5 pr-4 text-slate-500 text-xs">{formatDate(row.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
