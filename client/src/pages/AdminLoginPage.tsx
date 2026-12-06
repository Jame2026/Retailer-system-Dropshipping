import React, { useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { useNotification } from '../context/NotificationContext.js';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { AdminProfile, LoginChallenge } from '../services/authService.js';
import { AdminAuthHeader } from '../components/auth/AdminAuthHeader.js';
import { ActiveSessionBanner } from '../components/auth/ActiveSessionBanner.js';
import { DemoAccountsPicker } from '../components/auth/DemoAccountsPicker.js';
import { AdminAuthForm } from '../components/auth/AdminAuthForm.js';
import { Logo } from '../components/common/Logo.js';

export const AdminLoginPage: React.FC = () => {
  const { user, login, logout, isAuthenticated, setSession } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as any)?.from || '/admin';

  const [email, setEmail] = useState('battambangprogrammer@gmail.com');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const loggedUser = await login(email, password, 'admin');
      showToast('success', 'Welcome back', `Signed in as ${loggedUser.name}`);
      navigate(from, { replace: true });
    } catch (err: any) {
      if (err?.code === 'otp_required' || err?.code === '2fa_setup_required') {
        showToast('info', 'Two-factor step required', 'Finish signing in on the secure login page.');
        navigate('/login', { state: { from, email } });
        return;
      }
      setErrorMessage(err.message || 'Login failed');
      showToast('error', 'Login Failed', err.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickFill = (presetEmail: string, presetPass: string) => {
    setEmail(presetEmail);
    setPassword(presetPass);
    setErrorMessage(null);
  };

  const handleGoogleSession = useCallback(
    (token: string, sessionUser: AdminProfile) => {
      if (sessionUser.role === 'customer') {
        setErrorMessage('Customer accounts cannot access the Admin Portal.');
        return;
      }
      setErrorMessage(null);
      setIsLoading(true);
      setSession(sessionUser.email, token, sessionUser);
      showToast('success', 'Google Sign-In Successful', `Welcome, ${sessionUser.name}!`);
      navigate(from, { replace: true });
    },
    [from, navigate, setSession, showToast]
  );

  // Staff signing in with Google still owe a 2FA step; the secure login page runs it.
  const handleGoogleChallenge = useCallback(
    (challenge: LoginChallenge) => {
      showToast('info', 'Two-factor step required', 'Finish signing in on the secure login page.');
      navigate('/login', { state: { from, email: challenge.user.email, challenge } });
    },
    [from, navigate, showToast]
  );

  return (
    <div className="min-h-screen bg-[#F4EFE6] flex flex-col justify-between font-['Plus_Jakarta_Sans',sans-serif] text-[#1F1C18]">
      <AdminAuthHeader />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 my-8">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <Logo size="lg" variant="stacked" showText={false} className="mx-auto mb-2" />


            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Admin Sign In
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Sign in to manage products, orders, and pricing
            </p>
          </div>

          {isAuthenticated && user && (
            <ActiveSessionBanner user={user} onLogout={logout} />
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-scale-up">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1 font-medium">{errorMessage}</div>
            </div>

          )}

          <DemoAccountsPicker onSelectAccount={handleQuickFill} />

          <AdminAuthForm
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            isLoading={isLoading}
            onSubmit={handleLoginSubmit}
            onGoogleSession={handleGoogleSession}
            onGoogleChallenge={handleGoogleChallenge}
            onGoogleError={(message) => {
              setIsLoading(false);
              setErrorMessage(message);
              showToast('error', 'Google Sign-In Failed', message);
            }}
          />
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        <p>© 2026 VOISEN. All rights reserved.</p>
      </footer>
    </div>
  );
};
