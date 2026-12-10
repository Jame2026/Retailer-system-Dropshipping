import React from 'react';
import { Select } from '../../common/Select.js';
import { Input } from '../../common/Input.js';
import { Button } from '../../common/Button.js';
import { Search, X } from 'lucide-react';
import type { PaymentFilters } from '../../../types/payments.types.js';

export interface PaymentFiltersBarProps {
  filters: PaymentFilters;
  statusCounts: Record<string, number>;
  onChange: (patch: PaymentFilters) => void;
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Awaiting payment',
  paid: 'Paid',
  refunded: 'Refunded',
  partially_refunded: 'Partially refunded',
  mismatch: 'Amount mismatch',
};

/** Status and date-range filters for the payments list (DS-37). */
export const PaymentFiltersBar: React.FC<PaymentFiltersBarProps> = ({ filters, statusCounts, onChange }) => {
  const statusOptions = [
    { value: '', label: 'All statuses' },
    ...Object.keys({ ...STATUS_LABELS, ...statusCounts }).map((key) => ({
      value: key,
      label: `${STATUS_LABELS[key] ?? key}${statusCounts[key] ? ` (${statusCounts[key]})` : ''}`,
    })),
  ];

  const hasFilters = Boolean(filters.status || filters.from || filters.to || filters.search);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-full sm:w-56">
        <Select
          label="Payment status"
          value={filters.status ?? ''}
          onChange={(e) => onChange({ status: e.target.value })}
          options={statusOptions}
        />
      </div>
      <div className="w-full sm:w-40">
        <Input label="From" type="date" value={filters.from ?? ''} onChange={(e) => onChange({ from: e.target.value })} />
      </div>
      <div className="w-full sm:w-40">
        <Input label="To" type="date" value={filters.to ?? ''} onChange={(e) => onChange({ to: e.target.value })} />
      </div>
      <div className="flex-1 min-w-[12rem]">
        <Input
          label="Search"
          value={filters.search ?? ''}
          onChange={(e) => onChange({ search: e.target.value })}
          placeholder="Order number, email or pi_..."
        />
      </div>
      <div className="flex items-center gap-2 pb-0.5">
        <Button variant="outline" size="sm" onClick={() => onChange({ ...filters })}>
          <Search className="w-3 h-3" /> Apply
        </Button>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ status: '', from: '', to: '', search: '' })}
          >
            <X className="w-3 h-3" /> Clear
          </Button>
        )}
      </div>
    </div>
  );
};
