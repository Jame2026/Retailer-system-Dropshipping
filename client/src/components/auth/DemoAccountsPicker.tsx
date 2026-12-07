import React from 'react';

export interface DemoAccountsPickerProps {
  onSelectAccount: (email: string, pass: string) => void;
}

export const DemoAccountsPicker: React.FC<DemoAccountsPickerProps> = ({
  onSelectAccount,
}) => {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center">
        Dev Quick-Fill Accounts
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onSelectAccount('battambangprogrammer@gmail.com', 'admin123')}
          className="p-2.5 rounded-xl border border-[#0E8478]/30 bg-[#f0faf9] hover:bg-[#0E8478]/10 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Admin</span>
            <span className="text-[9px] font-bold text-[#0E8478] bg-white px-1.5 py-0.5 rounded border border-[#0E8478]/20">
              superadmin
            </span>
          </div>
          <p className="text-[10px] text-slate-500 truncate mt-0.5">battambangprogrammer@gmail.com</p>
        </button>

        <button
          type="button"
          onClick={() => onSelectAccount('operator@retailer-system.com', 'operator123')}
          className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Operator</span>
            <span className="text-[9px] font-bold text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-200">
              operator
            </span>
          </div>
          <p className="text-[10px] text-slate-500 truncate mt-0.5">operator@retailer-system.com</p>
        </button>

        <button
          type="button"
          onClick={() => onSelectAccount('support@retailer-system.com', 'support123')}
          className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 text-left transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Support</span>
            <span className="text-[9px] font-bold text-amber-800 bg-white px-1.5 py-0.5 rounded border border-amber-200">
              support
            </span>
          </div>
          <p className="text-[10px] text-slate-500 truncate mt-0.5">support@retailer-system.com</p>
        </button>
      </div>
    </div>
  );
};
