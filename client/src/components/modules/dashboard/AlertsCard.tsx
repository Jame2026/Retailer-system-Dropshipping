import React from 'react';
import { AlertTriangle } from 'lucide-react';

export interface AlertsCardProps {
  countText?: string;
  isActiveFilter?: boolean;
  onToggleFilter?: () => void;
}

export const AlertsCard: React.FC<AlertsCardProps> = ({
  countText = '0 Alerts',
  isActiveFilter = false,
  onToggleFilter,
}) => {
  return (
    <button
      type="button"
      onClick={onToggleFilter}
      aria-pressed={onToggleFilter ? isActiveFilter : undefined}
      disabled={!onToggleFilter}
      className={`w-full text-left bg-white border rounded-2xl p-5 shadow-sm transition-all ${
        onToggleFilter ? 'cursor-pointer hover:border-primary hover:shadow-md' : 'cursor-default'
      } ${isActiveFilter ? 'border-primary bg-primary-tint/50 ring-2 ring-primary/15' : 'border-slate-200'}`}
      title={onToggleFilter ? 'Click to toggle filtering issue orders' : undefined}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-900">Operations Alerts</h3>
        {isActiveFilter && (
          <span className="text-[10px] font-bold text-primary-dark bg-primary-tint border border-primary/25 px-2 py-0.5 rounded-full">
            Filter Active
          </span>
        )}
      </div>
      <div className="flex items-center gap-3.5">
        <div className="w-9 h-9 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div>
          <span className="text-base font-bold text-slate-900">{countText}</span>
          <p className="text-[11px] text-slate-500">
            {isActiveFilter ? 'Showing orders needing attention' : 'Click to filter billing, hold & manual review orders'}
          </p>
        </div>
      </div>
    </button>
  );
};
