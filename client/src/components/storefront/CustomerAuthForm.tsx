import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const INPUT_BASE =
  'w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white text-slate-900 placeholder-slate-400 focus:outline-none transition-colors';

function fieldClass(touched: boolean, valid: boolean): string {
  if (!touched) return `${INPUT_BASE} border-slate-200 focus:border-[#0E8478] focus:ring-2 focus:ring-[#0E8478]/10`;
  if (valid) return `${INPUT_BASE} border-[#0E8478]/60 focus:border-[#0E8478] focus:ring-2 focus:ring-[#0E8478]/10`;
  return `${INPUT_BASE} border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10`;
}

export interface CustomerAuthFormProps {
  mode: 'login' | 'register';
  name: string;
  email: string;
  password: string;
  loading: boolean;
  error: string;
  touched: { name: boolean; email: boolean; password: boolean };
  onChangeName: (v: string) => void;
  onChangeEmail: (v: string) => void;
  onChangePassword: (v: string) => void;
  onTouch: (field: 'name' | 'email' | 'password') => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CustomerAuthForm: React.FC<CustomerAuthFormProps> = ({
  mode, name, email, password, loading, error, touched,
  onChangeName, onChangeEmail, onChangePassword, onTouch, onSubmit,
}) => {
  const [showPass, setShowPass] = useState(false);

  const validName = name.trim().length >= 2;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPassword =
    mode === 'register'
      ? password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password)
      : password.length >= 6;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3">
      {mode === 'register' && (
        <div className="space-y-1">
          <label htmlFor="customer-auth-name" className="sr-only">Full Name</label>
          <div className="relative">
            <input
              id="customer-auth-name"
              type="text" placeholder="Full Name" value={name}
              onChange={(e) => onChangeName(e.target.value)} onBlur={() => onTouch('name')}
              className={fieldClass(touched.name, validName)} autoComplete="name"
            />
            {touched.name && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {validName ? <CheckCircle2 className="w-4 h-4 text-[#0E8478]" /> : <AlertCircle className="w-4 h-4 text-rose-500" />}
              </span>
            )}
          </div>
          {touched.name && !validName && <p className="text-[11px] text-rose-500 pl-1">Enter your full name</p>}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="customer-auth-email" className="sr-only">Email address</label>
        <div className="relative">
          <input
            id="customer-auth-email"
            type="email" placeholder="Email address" value={email}
            onChange={(e) => onChangeEmail(e.target.value)} onBlur={() => onTouch('email')}
            className={fieldClass(touched.email, validEmail)} autoComplete="email"
          />
          {touched.email && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              {validEmail ? <CheckCircle2 className="w-4 h-4 text-[#0E8478]" /> : <AlertCircle className="w-4 h-4 text-rose-500" />}
            </span>
          )}
        </div>
        {touched.email && !validEmail && <p className="text-[11px] text-rose-500 pl-1">Enter a valid email address</p>}
      </div>

      <div className="space-y-1">
        <label htmlFor="customer-auth-password" className="sr-only">Password</label>
        <div className="relative">
          <input
            id="customer-auth-password"
            type={showPass ? 'text' : 'password'}
            placeholder={mode === 'register' ? 'Password (8+ chars, letters & numbers)' : 'Password'}
            value={password} onChange={(e) => onChangePassword(e.target.value)} onBlur={() => onTouch('password')}
            className={`${fieldClass(touched.password, validPassword)} pr-10`}
            autoComplete={
              /* These are the standard HTML autocomplete tokens, not credentials — they tell a
                 password manager whether to offer a saved password or generate a new one.
                 Removing them would break password managers, so this is not a finding.
                 safe-anything:ignore secret.hardcoded-password */
              mode === 'register' ? 'new-password' : 'current-password'
            }
          />
          <button
            type="button" onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? 'Hide password' : 'Show password'}
            aria-pressed={showPass}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
          >
            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {touched.password && !validPassword && (
          <p className="text-[11px] text-rose-500 pl-1">
            {mode === 'register' ? 'Use at least 8 characters with letters and numbers' : 'Password must be at least 6 characters'}
          </p>
        )}
        {mode === 'register' && touched.password && validPassword && (
          <div className="flex items-center gap-1 pl-1 pt-0.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className={`h-1 flex-1 rounded-full transition-colors ${password.length >= n * 4 ? 'bg-[#0E8478]' : 'bg-slate-200'}`} />
            ))}
            <span className="text-[10px] text-slate-500 ml-1">
              {password.length < 8 ? 'Fair' : password.length < 12 ? 'Good' : 'Strong'}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit" disabled={loading}
        className="w-full py-2.5 rounded-xl bg-[#0E8478] hover:bg-[#0a6b61] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-70"
      >
        {loading ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> {mode === 'login' ? 'Signing in...' : 'Creating account...'}</>
        ) : (
          <>{mode === 'login' ? 'Sign In' : 'Create Account'} <ArrowRight className="w-4 h-4" /></>
        )}
      </button>

      {mode === 'login' && (
        <p className="text-center text-[11px] text-slate-400">
          Need help?{' '}
          <a href="mailto:support@voisen-store.com" className="text-[#0E8478] hover:underline font-medium">
            Contact support
          </a>
        </p>
      )}
    </form>
  );
};
