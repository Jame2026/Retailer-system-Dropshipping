import { Card } from "../common/Card";
import { Button } from "../common/Button";
import { useNotification } from "../../context/NotificationContext";
import { authService } from "../../services/authService";
import { CachedProfile, resizeImageToDataUrl } from "../../utils/profileCache";
import { ProfileAvatarUploader } from "./ProfileAvatarUploader";
import { EditProfileModal } from "./EditProfileModal";
import { Trash2, Mail, ShieldCheck, ShieldAlert, Clock, Fingerprint, Edit3, Copy, Check } from "lucide-solid";
import { createSignal, ParentComponent } from "solid-js";
export interface ProfileHeaderCardProps {
  profile: CachedProfile | null;
  loading: boolean;
  loadError: string;
  onChanged: (profile: CachedProfile) => void;
}
const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const ProfileHeaderCard: ParentComponent<ProfileHeaderCardProps> = __props => {
  const {
    showToast
  } = useNotification();
  const [uploading, setUploading] = createSignal(false);
  const [isEditModalOpen, setIsEditModalOpen] = createSignal(false);
  const [copiedId, setCopiedId] = createSignal(false);
  const displayName = __props.profile?.name || 'Administrator';
  const displayEmail = __props.profile?.email || '';
  const displayRole = __props.profile?.role || 'admin';
  const avatarUrl = __props.profile?.avatarUrl || null;
  const twoFactorOn = __props.profile?.twoFactorEnabled ?? false;
  const roleBadge = displayRole === 'superadmin' ? 'bg-teal-50 text-teal-700 border-teal-200' : displayRole === 'operator' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-100 text-slate-700 border-slate-200';
  const handleFilePicked = async (e: Event & {
    currentTarget: HTMLInputElement;
    target: HTMLInputElement;
  }) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) return showToast('error', 'Image too large', 'Choose an image under 8 MB.');
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 320, 0.85);
      const fresh = await authService.updateAvatar(dataUrl);
      __props.onChanged(fresh as CachedProfile);
      showToast('success', 'Profile picture updated', 'Your new photo is now live.');
    } catch (err) {
      showToast('error', 'Upload failed', err instanceof Error ? err.message : '');
    } finally {
      setUploading(false);
    }
  };
  const handleRemove = async () => {
    setUploading(true);
    try {
      const fresh = await authService.removeAvatar();
      __props.onChanged(fresh as CachedProfile);
      showToast('success', 'Profile picture removed', 'You are back to the initials avatar.');
    } catch (err) {
      showToast('error', 'Remove failed', err instanceof Error ? err.message : '');
    } finally {
      setUploading(false);
    }
  };
  const copyId = async () => {
    if (!__props.profile?.id) return;
    await navigator.clipboard.writeText(__props.profile.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
    showToast('success', 'ID Copied', 'Account UUID copied to clipboard.');
  };
  return <>
      <Card className="p-0 overflow-hidden border-slate-200 shadow-sm">
        <div class="h-28 sm:h-32 bg-gradient-to-r from-slate-100 via-teal-50/70 to-emerald-50/80 border-b border-slate-200/80 relative overflow-hidden">
          <div class="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-teal-200/30 blur-2xl pointer-events-none" />
          <div class="absolute -bottom-8 -left-8 w-40 h-40 rounded-full bg-indigo-100/40 blur-2xl pointer-events-none" />
          <div class="absolute top-3 right-4">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/95 text-teal-800 shadow-xs border border-teal-200/70 backdrop-blur-sm">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active Admin
            </span>
          </div>
        </div>

        <div class="px-5 sm:px-6 pb-6">
          {__props.loadError ? <p class="text-xs text-rose-500 mt-4">{__props.loadError}</p> : null}
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14">
            <div class="flex flex-col sm:flex-row sm:items-end gap-4">
              <ProfileAvatarUploader avatarUrl={avatarUrl} displayName={displayName} uploading={uploading()} onFilePicked={handleFilePicked} />
              <div class="min-w-0 sm:pb-1.5">
                <div class="flex flex-wrap items-center gap-2.5">
                  <h2 class="text-xl font-bold text-slate-900 truncate">{__props.loading && !__props.profile ? 'Loading…' : displayName}</h2>
                  <span class={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${roleBadge}`}>{displayRole}</span>
                </div>
                <p class="text-xs text-slate-500 truncate flex items-center gap-1.5 mt-1"><Mail class="w-3.5 h-3.5 shrink-0 text-slate-400" />{displayEmail || '—'}</p>
              </div>
            </div>

            <div class="flex items-center gap-2 sm:pb-1.5">
              <Button variant="secondary" size="sm" onClick={() => setIsEditModalOpen(true)} className="border-slate-200 text-slate-700 hover:bg-slate-50">
                <Edit3 class="w-3.5 h-3.5" /> Edit Profile
              </Button>
              {avatarUrl && <Button variant="ghost" size="sm" onClick={handleRemove} disabled={uploading()} className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200">
                  <Trash2 class="w-3.5 h-3.5" /> Remove
                </Button>}
            </div>
          </div>

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p class="text-[11px] text-slate-500 flex items-center gap-1.5 mb-1 font-medium">
                {twoFactorOn ? <ShieldCheck class="w-3.5 h-3.5 text-teal-600" /> : <ShieldAlert class="w-3.5 h-3.5 text-amber-500" />}
                Two-Factor Security
              </p>
              <p class={`text-xs font-bold ${twoFactorOn ? 'text-teal-700' : 'text-amber-700'}`}>{__props.profile == null ? '…' : twoFactorOn ? 'Enabled & Active' : 'Not Configured'}</p>
            </div>

            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p class="text-[11px] text-slate-500 flex items-center gap-1.5 mb-1 font-medium"><Clock class="w-3.5 h-3.5 text-indigo-500" /> Last Sign-in</p>
              <p class="text-xs font-bold text-slate-800">{__props.profile?.lastLoginAt ? new Date(__props.profile.lastLoginAt).toLocaleString() : 'Current Session'}</p>
            </div>

            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p class="text-[11px] text-slate-500 flex items-center gap-1.5 mb-1 font-medium"><Mail class="w-3.5 h-3.5 text-teal-600" /> Email Identity</p>
              <p class="text-xs font-bold text-slate-800 break-all">{displayEmail || '—'}</p>
            </div>

            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div class="flex items-center justify-between mb-1">
                <p class="text-[11px] text-slate-500 flex items-center gap-1.5 font-medium"><Fingerprint class="w-3.5 h-3.5 text-slate-400" /> Account UUID</p>
                {__props.profile?.id && <button type="button" onClick={copyId} title="Copy Account UUID" class="text-slate-400 hover:text-slate-600 transition-colors">
                    {copiedId() ? <Check class="w-3 h-3 text-teal-600" /> : <Copy class="w-3 h-3" />}
                  </button>}
              </div>
              <p class="text-[11px] font-mono text-slate-600 truncate">{__props.profile?.id || '—'}</p>
            </div>
          </div>
        </div>
      </Card>

      <EditProfileModal isOpen={isEditModalOpen()} profile={__props.profile} onClose={() => setIsEditModalOpen(false)} onUpdated={__props.onChanged} />
    </>;
};
export default ProfileHeaderCard;
