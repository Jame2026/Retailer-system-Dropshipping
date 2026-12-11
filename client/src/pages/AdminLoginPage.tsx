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
import { OtpStage } from '../components/auth/OtpStage.js';
import { TwoFactorSetupStage } from '../components/auth/TwoFactorSetupStage.js';
import { authService } from '../services/authService.js';
import { Logo } from '../components/common/Logo.js';
import { getSafeAdminRedirect } from '../utils/adminAccess.js';

export const AdminLoginPage: React.FC = () => {
  const { user, login, logout, isAuthenticated, setSession } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();

  const handoff = (location.state ?? {}) as { from?: string; challenge?: LoginChallenge };
  const from = getSafeAdminRedirect(handoff.from);

  const [email, setEmail] = useState(import.meta.env.DEV ? 'battambangprogrammer@gmail.com' : '');
  const [password, setPassword] = useState(import.meta.env.DEV ? 'admin123' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(handoff.challenge ?? null);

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
        showToast('info', 'Two-factor verification', 'Enter your authenticator code to continue.');
        setChallenge(err.challenge);
        return;
      }
      setErrorMessage(err.message || 'Login failed');
      showToast('error', 'Login Failed', err.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (otp: string) => {
    if (!challenge || challenge.status !== 'otp_required') return;
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const session = await authService.verifyOtp(challenge.otpSession, otp);
      setSession(session.user.email, session.token, session.user);
      showToast('success', 'Welcome back', `Signed in as ${session.user.name}`);
      navigate(from, { replace: true });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Invalid authentication code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnable2faSubmit = async (otp: string) => {
    if (!challenge || challenge.status !== '2fa_setup_required') return;
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const session = await authService.enable2fa(challenge.setupToken, otp);
      setSession(session.user.email, session.token, session.user);
      showToast('success', 'Two-factor enabled', 'Authenticator protection is now active.');
      navigate(from, { replace: true });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Invalid setup code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRotateSecret = async () => {
    if (!challenge || challenge.status !== '2fa_setup_required') return;
    setErrorMessage(null);
    try {
      const refreshed = await authService.setup2fa(challenge.setupToken);
      setChallenge({ ...challenge, secret: refreshed.secret, otpauthUri: refreshed.otpauthUri });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not regenerate secret');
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

  const handleGoogleChallenge = useCallback(
    (nextChallenge: LoginChallenge) => {
      showToast('info', 'Two-factor step required', 'Complete authenticator verification to continue.');
      setErrorMessage(null);
      setIsLoading(false);
      setChallenge(nextChallenge);
    },
    [showToast]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between font-['Plus_Jakarta_Sans',sans-serif] text-slate-900">
      <AdminAuthHeader />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 my-8">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <Logo size="lg" variant="stacked" showText={false} className="mx-auto mb-2" />
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Admin Sign In</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Sign in to manage orders, supplier catalog, and pricing automation
            </p>
          </div>

          {isAuthenticated && user && !challenge && <ActiveSessionBanner user={user} onLogout={logout} />}

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-scale-up">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1 font-medium">{errorMessage}</div>
            </div>
          )}

          {challenge?.status === 'otp_required' ? (
            <OtpStage
              loading={isLoading}
              error={errorMessage || ''}
              onSubmit={handleOtpSubmit}
              onBack={() => { setChallenge(null); setErrorMessage(null); }}
            />
          ) : challenge?.status === '2fa_setup_required' ? (
            <TwoFactorSetupStage
              loading={isLoading}
              error={errorMessage || ''}
              secret={challenge.secret}
              otpauthUri={challenge.otpauthUri}
              onSubmit={handleEnable2faSubmit}
              onRotate={handleRotateSecret}
            />
          ) : (
            <>
              {import.meta.env.DEV && <DemoAccountsPicker onSelectAccount={handleQuickFill} />}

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
            </>
          )}
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
        <p>Â© {new Date().getFullYear()} Dropship Core Â· Store Operations</p>
      </footer>
    </div>
  );
};
