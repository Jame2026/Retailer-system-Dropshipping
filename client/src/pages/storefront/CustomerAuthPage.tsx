import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Heart, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { Logo } from '../../components/common/Logo.js';
import { GoogleLoginButton } from '../../components/auth/GoogleLoginButton.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { authService, AdminProfile } from '../../services/authService.js';
import { savedProductService } from '../../services/savedProductService.js';

const BRAND = '#0E8478';
const BRAND_DARK = '#0a6b61';
const BRAND_LIGHT = '#f0faf9';

const INPUT = `w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white text-slate-900 placeholder-slate-400
  focus:outline-none transition-colors`;

function fieldClass(touched: boolean, valid: boolean) {
  if (!touched) return `${INPUT} border-slate-200 focus:border-[#0E8478] focus:ring-2 focus:ring-[#0E8478]/10`;
  if (valid) return `${INPUT} border-green-400 focus:border-green-500 focus:ring-2 focus:ring-green-500/10`;
  return `${INPUT} border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/10`;
}

export const CustomerAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const { showToast } = useNotification();

  const handoff = (location.state ?? {}) as { from?: string };
  const redirectTo = handoff.from && !handoff.from.startsWith('/admin') ? handoff.from : '/user';
  const hasPendingSave = typeof window !== 'undefined' && Boolean(localStorage.getItem('voisen_pending_save'));

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // touched state for inline validation
  const [t, setT] = useState({ name: false, email: false, password: false });
  const touch = (field: keyof typeof t) => setT((prev) => ({ ...prev, [field]: true }));

  const validName = name.trim().length >= 2;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPassword = password.length >= 6;

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    setT({ name: false, email: false, password: false });
  };

  const finishAuth = (token: string, user: AdminProfile) => {
    setSession(user.email, token, user);
    showToast('success', 'Welcome!', `Signed in as ${user.name}`);
    navigate(redirectTo, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setT({ name: true, email: true, password: true });
    if (!validEmail || !validPassword || (mode === 'register' && !validName)) return;

    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const session = await savedProductService.registerCustomer({ name, email, password });
        finishAuth(session.token, session.user);
        return;
      }
      const res = await authService.login(email, password);
      if (res.status === 'authenticated') {
        finishAuth(res.token, res.user);
      } else {
        showToast('info', 'Two-factor required', 'Complete sign-in on the verification screen.');
        navigate('/login', { state: { from: redirectTo, email } });
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Authentication failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

        {/* Header */}
        <div className="px-7 pt-8 pb-5 text-center space-y-3 border-b border-slate-100">
          <Link to="/" className="inline-flex justify-center">
            <Logo size="lg" variant="stacked" mode="storefront" />
          </Link>
          <p className="text-xs text-slate-500">
            {mode === 'login' ? 'Sign in to track orders & save favourites' : 'Create your free account in seconds'}
          </p>
        </div>

        <div className="px-7 py-6 space-y-5">

          {/* Pending save notice */}
          {hasPendingSave && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              <Heart className="w-4 h-4 fill-red-400 text-red-400 shrink-0" />
              Sign in to finish saving your selected product.
            </div>
          )}

          {/* Mode toggle */}
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`flex-1 py-2 rounded-lg transition-all ${
                  mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3">

            {mode === 'register' && (
              <div className="space-y-1">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => touch('name')}
                    className={fieldClass(t.name, validName)}
                    autoComplete="name"
                  />
                  {t.name && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2">
                      {validName
                        ? <CheckCircle2 className="w-4 h-4 text-green-500" />
                        : <AlertCircle className="w-4 h-4 text-red-400" />}
                    </span>
                  )}
                </div>
                {t.name && !validName && (
                  <p className="text-[11px] text-red-500 pl-1">Enter your full name</p>
                )}
              </div>
            )}

            <div className="space-y-1">
              <div className="relative">
                <input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => touch('email')}
                  className={fieldClass(t.email, validEmail)}
                  autoComplete="email"
                />
                {t.email && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {validEmail
                      ? <CheckCircle2 className="w-4 h-4 text-green-500" />
                      : <AlertCircle className="w-4 h-4 text-red-400" />}
                  </span>
                )}
              </div>
              {t.email && !validEmail && (
                <p className="text-[11px] text-red-500 pl-1">Enter a valid email address</p>
              )}
            </div>

            <div className="space-y-1">
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder={mode === 'register' ? 'Password (min 6 characters)' : 'Password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => touch('password')}
                  className={`${fieldClass(t.password, validPassword)} pr-10`}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                  tabIndex={-1}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {t.password && !validPassword && (
                <p className="text-[11px] text-red-500 pl-1">Password must be at least 6 characters</p>
              )}
              {mode === 'register' && t.password && validPassword && (
                <div className="flex gap-1 pl-1 pt-0.5">
                  {[1,2,3].map((n) => (
                    <div key={n} className={`h-1 flex-1 rounded-full transition-colors ${
                      password.length >= n * 4 ? 'bg-[#0E8478]' : 'bg-slate-200'
                    }`} />
                  ))}
                  <span className="text-[10px] text-slate-400 ml-1">
                    {password.length < 8 ? 'Weak' : password.length < 12 ? 'Good' : 'Strong'}
                  </span>
                </div>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ backgroundColor: loading ? '#0a6b61' : BRAND }}
              className="w-full py-2.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-70"
              onMouseEnter={(e) => { if (!loading) (e.currentTarget as HTMLButtonElement).style.backgroundColor = BRAND_DARK; }}
              onMouseLeave={(e) => { if (!loading) (e.currentTarget as HTMLButtonElement).style.backgroundColor = BRAND; }}
            >
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" /> {mode === 'login' ? 'Signing in...' : 'Creating account...'}</>
                : <>{mode === 'login' ? 'Sign In' : 'Create Account'} <ArrowRight className="w-4 h-4" /></>}
            </button>

            {mode === 'login' && (
              <p className="text-center text-[11px] text-slate-400">
                Forgot your password?{' '}
                <Link to="/account/login" className="text-[#0E8478] hover:underline font-medium">
                  Contact support
                </Link>
              </p>
            )}
          </form>

          <GoogleLoginButton onSession={finishAuth} onError={(msg) => setError(msg)} />

          <p className="text-center text-[11px] text-slate-400 pt-1">
            <Link to="/" className="text-[#0E8478] hover:underline font-medium">
              ← Back to Store
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
