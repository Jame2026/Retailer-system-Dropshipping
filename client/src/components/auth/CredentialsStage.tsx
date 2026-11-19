import { Button } from "../common/Button";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-solid";
import { mergeProps, createSignal, ParentComponent } from "solid-js";
export interface CredentialsStageProps {
  loading: boolean;
  error: string;
  defaultEmail?: string;
  onSubmit: (email: string, password: string) => void;
  onForgotPassword?: () => void;
}
const REMEMBER_KEY = 'remembered_email';
const fieldClass = 'w-full bg-white border border-slate-300 rounded-xl py-2.5 text-sm text-slate-900 placeholder-slate-400 ' + 'focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-all duration-150 ' + 'disabled:opacity-50 disabled:bg-slate-50 shadow-sm';
export const CredentialsStage: ParentComponent<CredentialsStageProps> = __props => {
  const __propsWithDefaults = mergeProps({
    defaultEmail: ''
  } as const, __props);
  const remembered = typeof window !== 'undefined' ? localStorage.getItem(REMEMBER_KEY) : null;
  const [email, setEmail] = createSignal(remembered || __propsWithDefaults.defaultEmail);
  const [password, setPassword] = createSignal('');
  const [remember, setRemember] = createSignal(Boolean(remembered));
  const [showPassword, setShowPassword] = createSignal(false);
  const handleSubmit = (e: Event) => {
    e.preventDefault();
    try {
      if (remember()) localStorage.setItem(REMEMBER_KEY, email());else localStorage.removeItem(REMEMBER_KEY);
    } catch {
      /* ignore storage errors (private mode, etc.) */
    }
    __propsWithDefaults.onSubmit(email(), password());
  };
  return <form onSubmit={handleSubmit} class="space-y-4">
      <div class="w-full space-y-1.5">
        <label for="login-email" class="block text-xs font-semibold text-slate-700">
          Email
        </label>
        <div class="relative">
          <Mail class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input id="login-email" type="email" autocomplete="username" required value={email()} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" class={`${fieldClass} pl-10 pr-3.5`} />
        </div>
      </div>

      <div class="w-full space-y-1.5">
        <label for="login-password" class="block text-xs font-semibold text-slate-700">
          Password
        </label>
        <div class="relative">
          <Lock class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input id="login-password" type={showPassword() ? 'text' : 'password'} autocomplete="current-password" required value={password()} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" class={`${fieldClass} pl-10 pr-11`} />
          <button type="button" onClick={() => setShowPassword(v => !v)} class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none" aria-label={showPassword() ? 'Hide password' : 'Show password'}>
            {showPassword() ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between pt-0.5">
        <label for="remember" class="flex items-center gap-2 cursor-pointer select-none">
          <input id="remember" type="checkbox" checked={remember()} onChange={e => setRemember(e.target.checked)} class="w-4 h-4 rounded border-slate-300 accent-teal-600 focus:ring-teal-500/30" />
          <span class="text-xs font-medium text-slate-600">Remember me</span>
        </label>
        {__propsWithDefaults.onForgotPassword && <button type="button" onClick={__propsWithDefaults.onForgotPassword} class="text-xs font-semibold text-teal-600 hover:text-teal-700">
            Forgot Password?
          </button>}
      </div>

      {__propsWithDefaults.error && <p class="text-xs text-rose-400 font-medium">{__propsWithDefaults.error}</p>}

      <Button type="submit" className="w-full" size="lg" isLoading={__propsWithDefaults.loading}>
        <ArrowRight class="w-4 h-4" />
        Sign In
      </Button>
    </form>;
};
export default CredentialsStage;
