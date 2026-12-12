import React, { useId, useRef, useState } from 'react';
import { CreditCard, ShieldCheck, Sparkles } from 'lucide-react';

export interface DemoPaymentSectionProps {
  formId: string;
  disabled?: boolean;
  onSubmitOutcome: (outcome: 'success' | 'failed' | 'cancelled') => Promise<void>;
  onError: (message: string) => void;
}

interface CardErrors {
  name?: string;
  number?: string;
  expiry?: string;
  cvc?: string;
}

const INPUT_BASE =
  'w-full min-h-[44px] px-3 py-2 text-base sm:text-sm rounded-lg border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-colors';

function formatCardNumber(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function detectBrand(number: string): string | null {
  const d = number.replace(/\D/g, '');
  if (d.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'Amex';
  return null;
}

function validateCard(fields: { name: string; number: string; expiry: string; cvc: string }): CardErrors {
  const errors: CardErrors = {};
  if (fields.name.trim().length < 2) errors.name = 'Enter the cardholder name.';
  const digits = fields.number.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) errors.number = 'Enter a 13–19 digit card number.';
  const expMatch = fields.expiry.match(/^(\d{2})\/(\d{2})$/);
  if (!expMatch) {
    errors.expiry = 'Use MM/YY format.';
  } else {
    const month = Number(expMatch[1]);
    const year = 2000 + Number(expMatch[2]);
    const now = new Date();
    const expired = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
    if (month < 1 || month > 12 || expired) errors.expiry = 'Enter a valid future expiry date.';
  }
  if (!/^\d{3,4}$/.test(fields.cvc.trim())) errors.cvc = 'Enter a 3 or 4 digit security code.';
  return errors;
}

export const DemoPaymentSection: React.FC<DemoPaymentSectionProps> = ({
  formId, disabled = false, onSubmitOutcome, onError,
}) => {
  const idPrefix = useId();
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [errors, setErrors] = useState<CardErrors>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);
  const expiryRef = useRef<HTMLInputElement>(null);
  const cvcRef = useRef<HTMLInputElement>(null);

  const brand = detectBrand(number);

  const applyPreset = (cardNumber: string) => {
    setName((prev) => prev || 'Alex Morgan');
    setNumber(formatCardNumber(cardNumber));
    setExpiry('12/29');
    setCvc('424');
    setErrors({});
    onError('');
  };

  const handleBlurField = (key: keyof CardErrors) => {
    const val = { name, number, expiry, cvc }[key];
    if (!val.trim()) return;
    const next = validateCard({ name, number, expiry, cvc });
    setErrors((prev) => ({ ...prev, [key]: next[key] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    const next = validateCard({ name, number, expiry, cvc });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      if (next.name) nameRef.current?.focus();
      else if (next.number) numberRef.current?.focus();
      else if (next.expiry) expiryRef.current?.focus();
      else if (next.cvc) cvcRef.current?.focus();
      onError('Please correct the highlighted card details.');
      return;
    }
    onError('');
    const digits = number.replace(/\D/g, '');
    await onSubmitOutcome(digits === '4000000000000002' ? 'failed' : 'success');
  };

  const cls = (hasErr?: string) =>
    `${INPUT_BASE} ${hasErr ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : 'border-slate-200 focus:border-primary focus:ring-primary/15'}`;

  return (
    <div className={`space-y-3 transition-opacity ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-200 shrink-0">
          Test Mode
        </span>
        <p className="text-xs text-slate-600 leading-relaxed">
          Card entries stay in your browser (no real charge). Add Stripe keys in{' '}
          <span className="font-semibold text-slate-800">Admin → Payments</span> when ready for live cards.
        </p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <Sparkles className="w-3 h-3 text-primary-dark" aria-hidden="true" />
          <span>Quick test scenarios</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <button type="button" onClick={() => applyPreset('4242424242424242')} disabled={disabled} className="py-2 px-2 rounded-lg border border-slate-200 bg-white hover:border-primary hover:bg-primary-tint/50 text-slate-800 font-semibold transition-colors">
            Approve (4242)
          </button>
          <button type="button" onClick={() => applyPreset('4000000000000002')} disabled={disabled} className="py-2 px-2 rounded-lg border border-rose-200 bg-white hover:border-rose-400 hover:bg-rose-50 text-rose-700 font-semibold transition-colors">
            Decline (0002)
          </button>
          <button type="button" onClick={() => void onSubmitOutcome('cancelled')} disabled={disabled} className="py-2 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 font-medium transition-colors">
            Cancel attempt
          </button>
        </div>
      </div>

      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <CreditCard className="w-4 h-4 text-primary-dark" aria-hidden="true" />
            <span>Card details</span>
            {brand && (
              <span className="px-2 py-0.5 rounded-full bg-primary-tint text-primary-dark text-[11px] font-semibold">
                {brand}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            <img src="/payment-icons/visa.svg" alt="" className="h-4 w-auto border border-slate-200 rounded-[3px] px-1 bg-white" />
            <img src="/payment-icons/mastercard.svg" alt="" className="h-4 w-auto border border-slate-200 rounded-[3px] px-1 bg-white" />
            <img src="/payment-icons/amex.svg" alt="" className="h-4 w-auto border border-slate-200 rounded-[3px] px-1 bg-white" />
          </div>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-cc-name`} className="block text-xs font-semibold text-slate-700 mb-1">Cardholder name *</label>
          <input ref={nameRef} id={`${idPrefix}-cc-name`} name="cc-name" type="text" autoComplete="cc-name" enterKeyHint="next" placeholder="Alex Morgan" value={name} onChange={(e) => { setName(e.target.value); setErrors((p) => ({ ...p, name: undefined })); }} onBlur={() => handleBlurField('name')} aria-invalid={!!errors.name} aria-describedby={errors.name ? `${idPrefix}-name-err` : undefined} className={cls(errors.name)} required />
          {errors.name && <p id={`${idPrefix}-name-err`} className="mt-1 text-xs text-rose-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-cc-num`} className="block text-xs font-semibold text-slate-700 mb-1">Card number *</label>
          <input ref={numberRef} id={`${idPrefix}-cc-num`} name="cc-number" type="text" inputMode="numeric" autoComplete="cc-number" enterKeyHint="next" maxLength={23} placeholder="4242 4242 4242 4242" value={number} onChange={(e) => { setNumber(formatCardNumber(e.target.value)); setErrors((p) => ({ ...p, number: undefined })); }} onBlur={() => handleBlurField('number')} aria-invalid={!!errors.number} aria-describedby={errors.number ? `${idPrefix}-num-err` : undefined} className={`${cls(errors.number)} font-mono`} required />
          {errors.number && <p id={`${idPrefix}-num-err`} className="mt-1 text-xs text-rose-600">{errors.number}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${idPrefix}-cc-exp`} className="block text-xs font-semibold text-slate-700 mb-0.5">Expiry date *</label>
            <span id={`${idPrefix}-exp-hint`} className="block text-[11px] text-slate-500 mb-1">Format: MM/YY</span>
            <input ref={expiryRef} id={`${idPrefix}-cc-exp`} name="cc-exp" type="text" inputMode="numeric" autoComplete="cc-exp" enterKeyHint="next" maxLength={5} placeholder="12/29" value={expiry} onChange={(e) => { setExpiry(formatExpiry(e.target.value)); setErrors((p) => ({ ...p, expiry: undefined })); }} onBlur={() => handleBlurField('expiry')} aria-invalid={!!errors.expiry} aria-describedby={`${idPrefix}-exp-hint${errors.expiry ? ` ${idPrefix}-exp-err` : ''}`} className={`${cls(errors.expiry)} font-mono`} required />
            {errors.expiry && <p id={`${idPrefix}-exp-err`} className="mt-1 text-xs text-rose-600">{errors.expiry}</p>}
          </div>
          <div>
            <label htmlFor={`${idPrefix}-cc-csc`} className="block text-xs font-semibold text-slate-700 mb-0.5">Security code *</label>
            <span id={`${idPrefix}-csc-hint`} className="block text-[11px] text-slate-500 mb-1">3 or 4 digits</span>
            <input ref={cvcRef} id={`${idPrefix}-cc-csc`} name="cc-csc" type="text" inputMode="numeric" autoComplete="cc-csc" enterKeyHint="done" maxLength={4} placeholder="424" value={cvc} onChange={(e) => { setCvc(e.target.value.replace(/\D/g, '').slice(0, 4)); setErrors((p) => ({ ...p, cvc: undefined })); }} onBlur={() => handleBlurField('cvc')} aria-invalid={!!errors.cvc} aria-describedby={`${idPrefix}-csc-hint${errors.cvc ? ` ${idPrefix}-csc-err` : ''}`} className={`${cls(errors.cvc)} font-mono`} required />
            {errors.cvc && <p id={`${idPrefix}-csc-err`} className="mt-1 text-xs text-rose-600">{errors.cvc}</p>}
          </div>
        </div>

        <p className="flex items-start gap-1.5 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
          <ShieldCheck className="w-3.5 h-3.5 mt-px shrink-0 text-primary-dark" aria-hidden="true" />
          <span>Encrypted Stripe Elements replaces this test form automatically once Stripe keys are configured.</span>
        </p>
      </form>
    </div>
  );
};
