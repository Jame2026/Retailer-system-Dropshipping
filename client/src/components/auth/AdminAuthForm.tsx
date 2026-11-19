import { User, Mail, Lock, ArrowRight, Eye, EyeOff } from "lucide-solid";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { AdminProfile } from "../../services/authService";
import { ParentComponent } from "solid-js";
export interface AdminAuthFormProps {
  mode: 'login' | 'register';
  name: string;
  setName: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  role: 'superadmin' | 'operator' | 'support';
  setRole: (v: 'superadmin' | 'operator' | 'support') => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  isLoading: boolean;
  onSubmit: (e: Event) => void;
  onGoogleSession: (token: string, user: AdminProfile) => void;
  onGoogleError: (error: string) => void;
}
export const AdminAuthForm: ParentComponent<AdminAuthFormProps> = __props => {
  return <form onSubmit={__props.onSubmit} class="space-y-4">
      {__props.mode === 'register' && <div>
          <label class="block text-xs font-bold text-slate-700 mb-1.5">
            Full Name
          </label>
          <div class="relative">
            <User class="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input type="text" required value={__props.name} onChange={e => __props.setName(e.target.value)} placeholder="e.g. Alex Morgan" class="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-100 transition-all font-medium" />
          </div>
        </div>}

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1.5">
          Email Address
        </label>
        <div class="relative">
          <Mail class="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input type="email" required value={__props.email} onChange={e => __props.setEmail(e.target.value)} placeholder="admin@retailer-system.com" class="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-3 text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-100 transition-all font-medium" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1.5">
          Password
        </label>
        <div class="relative">
          <Lock class="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input type={__props.showPassword ? 'text' : 'password'} required value={__props.password} onChange={e => __props.setPassword(e.target.value)} placeholder="••••••••" class="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-11 py-3 text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-100 transition-all font-medium" />
          <button type="button" onClick={() => __props.setShowPassword(!__props.showPassword)} class="absolute right-3 top-3 text-slate-400 hover:text-slate-700 p-0.5 rounded transition-colors" title={__props.showPassword ? 'Hide password' : 'Show password'}>
            {__props.showPassword ? <EyeOff class="w-4 h-4" /> : <Eye class="w-4 h-4" />}
          </button>
        </div>
      </div>

      {__props.mode === 'register' && <div>
          <label class="block text-xs font-bold text-slate-700 mb-1.5">
            Role
          </label>
          <select value={__props.role} onChange={e => __props.setRole(e.target.value as any)} class="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-3 text-xs text-slate-900 focus:outline-none focus:border-teal-600 font-medium cursor-pointer">
            <option value="superadmin">Admin (Full Access)</option>
            <option value="operator">Operator (Orders & Fulfillment)</option>
            <option value="support">Support (Customer Service)</option>
          </select>
        </div>}

      <button type="submit" disabled={__props.isLoading} class="w-full py-3.5 px-4 bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 mt-6">
        {__props.isLoading ? <span>Signing in...</span> : <>
            <span>{__props.mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            <ArrowRight class="w-4 h-4" />
          </>}
      </button>

      {__props.mode === 'login' && <GoogleLoginButton onSession={__props.onGoogleSession} onError={__props.onGoogleError} />}
    </form>;
};
