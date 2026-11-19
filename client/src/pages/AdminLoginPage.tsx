import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { useLocation, useNavigate } from "@solidjs/router";
import { ShieldCheck, LogIn, UserPlus, AlertCircle } from "lucide-solid";
import { AdminProfile } from "../services/authService";
import { AdminAuthHeader } from "../components/auth/AdminAuthHeader";
import { ActiveSessionBanner } from "../components/auth/ActiveSessionBanner";
import { DemoAccountsPicker } from "../components/auth/DemoAccountsPicker";
import { AdminAuthForm } from "../components/auth/AdminAuthForm";
import { Logo } from "../components/common/Logo";
import { createSignal, ParentComponent } from "solid-js";
export const AdminLoginPage: ParentComponent = () => {
  const {
    user,
    login,
    register,
    logout,
    isAuthenticated,
    setSession
  } = useAuth();
  const {
    showToast
  } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from || '/admin';
  const [mode, setMode] = createSignal<'login' | 'register'>('login');
  const [email, setEmail] = createSignal('battambangprogrammer@gmail.com');
  const [password, setPassword] = createSignal('admin123');
  const [showPassword, setShowPassword] = createSignal(false);
  const [name, setName] = createSignal('');
  const [role, setRole] = createSignal<'superadmin' | 'operator' | 'support'>('superadmin');
  const [isLoading, setIsLoading] = createSignal(false);
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null);
  const handleLoginSubmit = async (e: Event) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const loggedUser = await login(email(), password());
      showToast('success', 'Welcome back', `Signed in as ${loggedUser.name}`);
      navigate(from, {
        replace: true
      });
    } catch (err: any) {
      if (err?.code === 'otp_required' || err?.code === '2fa_setup_required') {
        showToast('info', 'Two-factor step required', 'Finish signing in on the secure login page.');
        navigate('/login', {
          state: {
            from,
            email: email()
          }
        });
        return;
      }
      setErrorMessage(err.message || 'Login failed');
      showToast('error', 'Login Failed', err.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };
  const handleRegisterSubmit = async (e: Event) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const newUser = await register({
        email: email(),
        password: password(),
        name: name(),
        role: role()
      });
      showToast('success', 'Account Created', `Account for ${newUser.name} created successfully.`);
      navigate(from, {
        replace: true
      });
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed');
      showToast('error', 'Registration Failed', err.message || 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };
  const handleQuickFill = (presetEmail: string, presetPass: string) => {
    setEmail(presetEmail);
    setPassword(presetPass);
    setErrorMessage(null);
  };
  const handleGoogleSession = (token: string, sessionUser: AdminProfile) => {
    setErrorMessage(null);
    setIsLoading(true);
    setSession(sessionUser.email, token, sessionUser);
    showToast('success', 'Google Sign-In Successful', `Welcome, ${sessionUser.name}!`);
    navigate(from, {
      replace: true
    });
  };
  return <div class="min-h-screen bg-[#F4EFE6] flex flex-col justify-between font-['Plus_Jakarta_Sans',sans-serif] text-[#1F1C18]">
      <AdminAuthHeader />

      <main class="flex-1 flex items-center justify-center p-4 sm:p-6 my-8">
        <div class="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-10 space-y-6">
          <div class="text-center space-y-2">
            <Logo size="lg" variant="stacked" showText={false} className="mx-auto mb-2" />


            <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {mode() === 'login' ? 'Admin Sign In' : 'Create Admin Account'}
            </h1>
            <p class="text-xs sm:text-sm text-slate-500">
              Sign in to manage products, orders, and pricing
            </p>
          </div>

          {isAuthenticated() && user() && <ActiveSessionBanner user={user()!} onLogout={logout} />}

          <div class="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button type="button" onClick={() => {
            setMode('login');
            setErrorMessage(null);
          }} class={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${mode() === 'login' ? 'bg-white text-slate-900 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-900'}`}>
              <LogIn class="w-3.5 h-3.5 text-teal-600" />
              <span>Sign In</span>
            </button>
            <button type="button" onClick={() => {
            setMode('register');
            setErrorMessage(null);
          }} class={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${mode() === 'register' ? 'bg-white text-slate-900 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-900'}`}>
              <UserPlus class="w-3.5 h-3.5 text-teal-600" />
              <span>Create Account</span>
            </button>
          </div>

          {errorMessage() && <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-scale-up">
              <AlertCircle class="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div class="flex-1 font-medium">{errorMessage()}</div>
            </div>}

          {mode() === 'login' && <DemoAccountsPicker onSelectAccount={handleQuickFill} />}

          <AdminAuthForm mode={mode()} name={name()} setName={setName} email={email()} setEmail={setEmail} password={password()} setPassword={setPassword} role={role()} setRole={setRole} showPassword={showPassword()} setShowPassword={setShowPassword} isLoading={isLoading()} onSubmit={mode() === 'login' ? handleLoginSubmit : handleRegisterSubmit} onGoogleSession={handleGoogleSession} onGoogleError={message => {
          setIsLoading(false);
          setErrorMessage(message);
          showToast('error', 'Google Sign-In Failed', message);
        }} />
        </div>
      </main>

      <footer class="py-6 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        <p>© 2026 VOISEN. All rights reserved.</p>
      </footer>
    </div>;
};
