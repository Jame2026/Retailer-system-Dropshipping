import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GoogleLoginButton } from '../components/auth/GoogleLoginButton.js';
import { CredentialsStage } from '../components/auth/CredentialsStage.js';
import { OtpStage } from '../components/auth/OtpStage.js';
import { TwoFactorSetupStage } from '../components/auth/TwoFactorSetupStage.js';
import { useAuth } from '../context/AuthContext.js';
import { useNotification } from '../context/NotificationContext.js';
import { authService, AdminProfile, LoginChallenge, LoginResult } from '../services/authService.js';
import { ShieldCheck } from 'lucide-react';
import { Card } from '../components/common/Card.js';
import { Logo } from '../components/common/Logo.js';

type Stage = 'credentials' | 'otp' | 'setup';

interface SetupState {
  setupToken: string;
  secret: string;
  otpauthUri: string;
}

const STAGE_SUBTITLE: Record<Stage, string> = {
  credentials: 'Sign in to manage orders, pricing and fulfillment',
  otp: 'Enter the 6-digit code from your authenticator app',
  setup: 'Set up two-factor authentication to protect your account',
};

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const { showToast } = useNotification();

  const handoff = (location.state ?? {}) as { from?: string; email?: string; challenge?: LoginChallenge };
  const redirectTo = handoff.from || '/admin';

  const [stage, setStage] = useState<Stage>('credentials');
  const [otpSession, setOtpSession] = useState('');
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fail = (message: string) => {
    setError(message);
    showToast('error', 'Sign-in blocked', message);
  };

  const completeLogin = (token: string, user: AdminProfile) => {
    if (user.role === 'customer') {
      fail('Customer accounts cannot access the Admin Portal.');
      return;
    }
    setSession(user.email, token, user);
    showToast('success', 'Welcome back', `Signed in as ${user.name}`);
    navigate(redirectTo, { replace: true });
  };

  // Password and Google sign-in both land here, so both get the same 2FA steps.
  const handleLoginResult = (result: LoginResult) => {
    setError('');
    if (result.status === 'authenticated') {
      completeLogin(result.token, result.user);
    } else if (result.status === 'otp_required') {
      setOtpSession(result.otpSession);
      setStage('otp');
    } else {
      setSetup({
        setupToken: result.setupToken,
        secret: result.secret,
        otpauthUri: result.otpauthUri,
      });
      setStage('setup');
    }
  };

  // A Google sign-in started on the admin page hands its pending 2FA step over here.
  useEffect(() => {
    if (handoff.challenge) handleLoginResult(handoff.challenge);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCredentials = async (email: string, password: string) => {
    setLoading(true);
    setError('');
    try {
      handleLoginResult(await authService.login(email, password, 'admin'));
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleOtp = async (otp: string) => {
    setLoading(true);
    setError('');
    try {
      const session = await authService.verifyOtp(otpSession, otp);
      completeLogin(session.token, session.user);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const handleEnable2fa = async (otp: string) => {
    if (!setup) return;
    setLoading(true);
    setError('');
    try {
      const session = await authService.enable2fa(setup.setupToken, otp);
      showToast('success', 'Two-factor enabled', 'Scan-the-app protection is now on for your account.');
      completeLogin(session.token, session.user);
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const rotateSecret = async () => {
    if (!setup) return;
    try {
      const fresh = await authService.setup2fa(setup.setupToken);
      setSetup({ ...setup, secret: fresh.secret, otpauthUri: fresh.otpauthUri });
      showToast('info', 'New secret generated', 'Scan the QR code again.');
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Could not rotate secret');
    }
  };

  const backToCredentials = () => {
    setStage('credentials');
    setError('');
    setSetup(null);
    setOtpSession('');
  };

  return (
    <div className="min-h-screen bg-[#F4EFE6] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Logo size="lg" variant="stacked" className="mb-2" />


          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Admin Sign In
          </h1>
          <p className="text-sm text-slate-400">{STAGE_SUBTITLE[stage]}</p>
        </div>

        <Card className="space-y-5">
          {stage === 'credentials' && (
            <>
              <CredentialsStage
                loading={loading}
                error={error}
                defaultEmail={handoff.email || 'admin@retailer-system.com'}
                onSubmit={handleCredentials}
                onForgotPassword={() =>
                  showToast(
                    'info',
                    'Password reset',
                    'Password resets are handled by an administrator. Contact support to regain access.'
                  )
                }
              />
              <GoogleLoginButton
                onSession={completeLogin}
                onChallenge={handleLoginResult}
                onError={(message) => {
                  setLoading(false);
                  setError(message);
                }}
              />
            </>
          )}

          {stage === 'otp' && <OtpStage loading={loading} error={error} onSubmit={handleOtp} onBack={backToCredentials} />}

          {stage === 'setup' && setup && (
            <TwoFactorSetupStage
              loading={loading}
              error={error}
              secret={setup.secret}
              otpauthUri={setup.otpauthUri}
              onSubmit={handleEnable2fa}
              onRotate={rotateSecret}
            />
          )}
        </Card>

        <p className="text-center text-[11px] text-slate-600">
          Secure login with two-factor authentication
        </p>
        <p className="text-center text-[11px] text-slate-500">
          Need an account?{' '}
          <Link className="font-semibold text-teal-600 hover:text-teal-700" to="/admin/login">
            Create an admin account
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
