import { createSignal, createEffect, createMemo, ParentComponent, onCleanup } from "solid-js";
import { useNavigate } from "@solidjs/router";
import { useAuth } from "../../context/AuthContext";
import { useNotification } from "../../context/NotificationContext";
import { authService } from "../../services/authService";
import { readCachedProfile, writeCachedProfile, PROFILE_UPDATED_EVENT, getLocalWriteSeq, isStaleProfileResponse } from "../../utils/profileCache";
import { ChevronDown } from "lucide-solid";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { HeaderProfileDropdown } from "./HeaderProfileDropdown";
export interface ProfileDetails {
  email: string;
  role: string;
  name: string;
  twoFactorEnabled?: boolean;
  lastLoginAt?: string | null;
  avatarUrl?: string | null;
}
export const HeaderUserMenu: ParentComponent = () => {
  const {
    user,
    logout
  } = useAuth();
  const {
    showToast
  } = useNotification();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [confirmOut, setConfirmOut] = createSignal(false);
  const [profile, setProfile] = createSignal<ProfileDetails | null>((() => readCachedProfile())());
  const [profileError, setProfileError] = createSignal('');
  let menuRef!: HTMLDivElement;
  let toggleRef!: HTMLButtonElement;
  let lastFetchedAt = 0;
  const refreshProfile = async () => {
    const now = Date.now();
    if (now - lastFetchedAt < 10_000) return;
    lastFetchedAt = now;
    const startedSeq = getLocalWriteSeq();
    try {
      const me = await authService.me();
      if (isStaleProfileResponse(startedSeq)) return;
      setProfile(me);
      setProfileError('');
      writeCachedProfile(me);
    } catch (err) {
      setProfile(current => {
        if (!current) {
          setProfileError(err instanceof Error ? err.message : 'Could not load profile');
        }
        return current;
      });
    }
  };
  createEffect(() => {
    refreshProfile();
  });
  createEffect(() => {
    if (menuOpen()) refreshProfile();
  });
  createEffect(() => {
    const onProfileUpdated = () => {
      const fresh = readCachedProfile();
      if (fresh) setProfile(fresh);
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated);
    onCleanup(() => window.removeEventListener(PROFILE_UPDATED_EVENT, onProfileUpdated));
    return;
  });
  createEffect(() => {
    if (!menuOpen()) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef?.contains(target) || toggleRef?.contains(target)) return;
      setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    onCleanup(() => document.removeEventListener('mousedown', onDocMouseDown));
    return;
  });
  const signOut = () => {
    logout();
    showToast('info', 'Signed out', 'Your session token was cleared.');
    navigate('/', {
      replace: true
    });
  };
  const displayName = createMemo(() => user()?.name || profile()?.name || 'James Admin');
  const displayRole = createMemo(() => user()?.role || profile()?.role || '');
  const displayEmail = createMemo(() => profile()?.email || user()?.email || '');
  return <>
      <button type="button" ref={toggleRef} onClick={() => setMenuOpen(open => !open)} onMouseEnter={refreshProfile} onFocus={refreshProfile} class="flex items-center gap-2 pl-1.5 pr-1 py-1 rounded-full hover:bg-slate-100 transition-colors focus:outline-none" title="View profile" aria-expanded={menuOpen()}>
        <div class="w-7 h-7 rounded-full overflow-hidden bg-[#D1EADC] text-[#064E3B] flex items-center justify-center font-bold text-xs shadow-2xs">
          {profile()?.avatarUrl ? <img src={profile()?.avatarUrl || undefined} alt={displayName()} class="w-full h-full object-cover rounded-full" /> : displayName()[0]?.toUpperCase() || 'J'}
        </div>
        <span class="text-xs font-bold text-[#111827] hidden sm:inline">{displayName()}</span>
        <ChevronDown class={`w-3.5 h-3.5 text-[#6B7280] transition-transform ${menuOpen() ? 'rotate-180' : ''}`} />
      </button>

      {menuOpen() && <HeaderProfileDropdown menuRef={element => {
      menuRef = element;
    }} profile={profile()} displayName={displayName()} displayEmail={displayEmail()} displayRole={displayRole()} profileError={profileError()} onNavigateProfile={() => {
      setMenuOpen(false);
      navigate('/profile');
    }} onSignOut={() => {
      setMenuOpen(false);
      setConfirmOut(true);
    }} />}

      <ConfirmDialog open={confirmOut()} title="Sign out of the dashboard?" message="Your session token will be cleared from this browser. You will need your password and authenticator code to sign back in." confirmLabel="Sign out" cancelLabel="Stay signed in" destructive onCancel={() => setConfirmOut(false)} onConfirm={() => {
      setConfirmOut(false);
      signOut();
    }} />
    </>;
};
