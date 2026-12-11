import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Logo } from '../../components/common/Logo.js';
import { GoogleLoginButton } from '../../components/auth/GoogleLoginButton.js';
import { CustomerAuthForm } from '../../components/storefront/CustomerAuthForm.js';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { authService, AdminProfile } from '../../services/authService.js';
import { savedProductService } from '../../services/savedProductService.js';
import { env } from '../../config/env.js';
import { resolveCustomerRedirect } from '../../utils/customerPortal.js';

export const CustomerAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { setSession } = useAuth();
  const { showToast } = useNotification();

  const handoff = (location.state ?? {}) as { from?: string; mode?: 'login' | 'register' };
  const redirectTo = resolveCustomerRedirect(handoff.from);
  const hasPendingSave = typeof window !== 'undefined' && Boolean(localStorage.getItem('voisen_pending_save'));
  const urlMode = searchParams.get('mode') === 'register' || handoff.mode === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<'login' | 'register'>(urlMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState({ name: false, email: false, password: false });

  useEffect(() => {
    setMode(urlMode);
  }, [urlMode]);

  const touch = (field: keyof typeof touched) => setTouched((prev) => ({ ...prev, [field]: true }));

  const validName = name.trim().length >= 2;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validPassword =
    mode === 'register'
      ? password.length >= 8 && /[a-zA-Z]/.test(password) && /\d/.test(password)
      : password.length >= 6;

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    setTouched({ name: false, email: false, password: false });
  };

  const finishAuth = (token: string, user: AdminProfile) => {
    setSession(user.email, token, user);
    showToast('success', 'Welcome!', `Signed in as ${user.name}`);
    navigate(redirectTo, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (!validEmail || !validPassword || (mode === 'register' && !validName)) return;

    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const session = await savedProductService.registerCustomer({ name, email, password });
        finishAuth(session.token, session.user);
        return;
      }
      const res = await authService.login(email, password, 'storefront');
      if (res.status === 'authenticated') {
        finishAuth(res.token, res.user);
      } else if (env.VITE_APP_MODE === 'all') {
        showToast('info', 'Two-factor required', 'Complete staff verification to continue.');
        navigate('/admin/login', { state: { from: redirectTo, challenge: res } });
      } else {
        setError('Staff accounts with two-factor authentication must sign in on the Admin Portal.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-7 pt-8 pb-5 text-center space-y-2 border-b border-slate-100">
          <Link to="/" className="inline-flex justify-center">
            <Logo size="lg" variant="stacked" mode="storefront" />
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className="text-xs text-slate-500">
            {mode === 'login' ? 'Sign in to track orders & save favourites' : 'Create your free account in seconds'}
          </p>
        </div>

        <div className="px-7 py-6 space-y-5">
          {hasPendingSave && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-primary-tint border border-primary/25 text-primary-dark text-xs font-medium">
              <Heart className="w-4 h-4 fill-primary text-primary-dark shrink-0" />
              Sign in to finish saving your selected product.
            </div>
          )}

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

          <CustomerAuthForm
            mode={mode} name={name} email={email} password={password} loading={loading} error={error}
            touched={touched} onChangeName={setName} onChangeEmail={setEmail} onChangePassword={setPassword}
            onTouch={touch} onSubmit={handleSubmit}
          />

          <GoogleLoginButton onSession={finishAuth} onError={setError} />

          <p className="text-center text-xs text-slate-600 pt-1">
            <Link to="/" className="text-primary-dark hover:underline font-medium">
              ← Back to Store
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
