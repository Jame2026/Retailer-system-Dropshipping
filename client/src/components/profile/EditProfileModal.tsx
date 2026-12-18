import React, { useEffect, useState } from 'react';
import { Dialog } from '../common/Dialog.js';
import { Input } from '../common/Input.js';
import { Button } from '../common/Button.js';
import { useNotification } from '../../context/NotificationContext.js';
import { authService } from '../../services/authService.js';
import { CachedProfile } from '../../utils/profileCache.js';
import { Check, Mail, Shield, CheckCircle2 } from 'lucide-react';

export interface EditProfileModalProps {
  isOpen: boolean;
  profile: CachedProfile | null;
  onClose: () => void;
  onUpdated: (profile: CachedProfile) => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen, profile, onClose, onUpdated,
}) => {
  const { showToast } = useNotification();
  const [name, setName] = useState(profile?.name || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) setName(profile?.name || '');
  }, [profile?.name, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('error', 'Name required', 'Please provide a valid display name.');
      return;
    }
    setSaving(true);
    try {
      const fresh = await authService.updateProfile(name.trim());
      onUpdated(fresh as CachedProfile);
      showToast('success', 'Profile updated', 'Your display name has been saved.');
      onClose();
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title="Edit Profile" description="Update your account display name" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Display Name" required value={name} onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Alex Morgan" helperText="Visible in dashboard navigation and audit entries."
        />

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email Address</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1">
              {profile?.email || '—'} <CheckCircle2 className="w-3.5 h-3.5 text-primary-dark" />
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> System Role</span>
            <span className="font-bold uppercase tracking-wider text-[10px] px-2 py-0.5 rounded bg-primary-tint text-primary-dark border border-primary/25">
              {profile?.role || 'operator'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="primary" type="submit" isLoading={saving} disabled={!name.trim()}>
            <Check className="w-4 h-4" /> Save Changes
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

export default EditProfileModal;
