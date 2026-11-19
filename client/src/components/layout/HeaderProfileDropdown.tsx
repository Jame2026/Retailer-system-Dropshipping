import { ShieldCheck, LogOut, KeyRound, Clock, Mail, User } from "lucide-solid";
import { Button } from "../common/Button";
import { ProfileDetails } from "./HeaderUserMenu";
import { ParentComponent } from "solid-js";
export interface HeaderProfileDropdownProps {
  menuRef: (element: HTMLDivElement) => void;
  profile: ProfileDetails | null;
  displayName: string;
  displayEmail: string;
  displayRole: string;
  profileError: string;
  onNavigateProfile: () => void;
  onSignOut: () => void;
}
export const HeaderProfileDropdown: ParentComponent<HeaderProfileDropdownProps> = __props => {
  return <div ref={__props.menuRef} class="absolute right-6 top-16 z-40 w-72 rounded-2xl border border-slate-200 bg-white shadow-2xl p-4 space-y-3">
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-xl overflow-hidden bg-slate-200 flex items-center justify-center text-slate-600 font-bold shadow-sm">
          {__props.profile?.avatarUrl ? <img src={__props.profile.avatarUrl} alt={__props.displayName} class="w-full h-full object-cover" /> : __props.displayName[0]?.toUpperCase() || 'A'}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-bold text-slate-900 truncate">{__props.displayName}</p>
          <p class="text-xs text-slate-500 truncate">{__props.displayEmail || 'loading…'}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2 text-[11px]">
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200">
          <p class="text-slate-500 flex items-center gap-1 mb-0.5">
            <ShieldCheck class="w-3 h-3" /> Role
          </p>
          <p class="text-slate-800 font-bold capitalize">{__props.displayRole || '—'}</p>
        </div>
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200">
          <p class="text-slate-500 flex items-center gap-1 mb-0.5">
            <KeyRound class="w-3 h-3" /> Two-factor
          </p>
          <p class={__props.profile?.twoFactorEnabled ? 'text-teal-600 font-bold' : 'text-amber-600 font-bold'}>
            {__props.profile == null ? '…' : __props.profile.twoFactorEnabled ? 'Enabled' : 'Not set up'}
          </p>
        </div>
      </div>

      <div class="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
        <p class="text-slate-500 flex items-center gap-1 mb-0.5">
          <Mail class="w-3 h-3" /> Email
        </p>
        <p class="text-slate-800 break-all">{__props.displayEmail || '—'}</p>
      </div>

      <div class="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
        <p class="text-slate-500 flex items-center gap-1 mb-0.5">
          <Clock class="w-3 h-3" /> Last login
        </p>
        <p class="text-slate-800">
          {__props.profileError ? <span class="text-rose-500">{__props.profileError}</span> : __props.profile?.lastLoginAt ? new Date(__props.profile.lastLoginAt).toLocaleString() : '…'}
        </p>
      </div>

      <button type="button" onClick={__props.onNavigateProfile} class="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors">
        <User class="w-3.5 h-3.5" />
        My Profile
        <span class="ml-auto text-[10px] text-slate-500">password &amp; 2FA</span>
      </button>

      <Button variant="danger" size="sm" className="w-full" onClick={__props.onSignOut}>
        <LogOut class="w-3.5 h-3.5" />
        Sign out
      </Button>
    </div>;
};
