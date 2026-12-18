import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import type { SecretView } from '../../../types/payments.types.js';

export interface SecretKeyFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  stored: SecretView;
  placeholder: string;
  helper?: string;
}

/**
 * A write-only secret (DS-37).
 *
 * The stored value is never fetched, so the box starts empty and leaving it
 * empty keeps whatever is saved. The badge shows the masked tail the server
 * sent, which is enough to tell two keys apart without revealing either.
 */
export const SecretKeyField: React.FC<SecretKeyFieldProps> = ({
  label, value, onChange, stored, placeholder, helper,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700">
          {label} {stored.isSet ? <span className="font-normal text-slate-400">(leave blank to keep)</span> : null}
        </label>
        {stored.isSet && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-tint text-primary-dark border border-primary/25">
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            {stored.masked || 'saved'}
            {stored.source === 'env' ? ' · from .env' : ''}
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
          placeholder={stored.isSet ? `Saved — enter a new value to replace it` : placeholder}
          className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-primary pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label}`}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {helper && <p className="text-[11px] text-slate-500">{helper}</p>}
    </div>
  );
};
