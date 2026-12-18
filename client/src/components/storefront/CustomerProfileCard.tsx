import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { User, Lock, Save, CheckCircle2, Eye, EyeOff, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { authService } from '../../services/authService.js';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder-slate-500 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-colors';

export const CustomerProfileCard: React.FC = () => {
  const { isAuthenticated, user, token, setSession, logout } = useAuth();
  const { showToast } = useNotification();

  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  if (!isAuthenticated || !user) {
    return (
      <div className="py-14 text-center rounded-xl border border-slate-200 bg-white p-8 space-y-3">
        <User className="w-8 h-8 text-primary-dark mx-auto" />
        <h3 className="text-sm font-bold text-slate-900">Sign in to manage your account</h3>
        <NavLink
          to="/account/login"
          state={{ from: '/user?tab=profile' }}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs transition-colors"
        >
          Sign In
        </NavLink>
      </div>
    );
  }

  const hasLen = newPassword.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(newPassword);
  const hasNumber = /\d/.test(newPassword);
  const passwordValid = hasLen && hasLetter && hasNumber && newPassword === confirmPassword;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingName(true);
    try {
      const updated = await authService.updateProfile(name.trim());
      if (token) {
        setSession(updated.email, token, { ...updated, lastLoginAt: updated.lastLoginAt ?? undefined });
      }
      showToast('success', 'Profile Updated', 'Your display name has been saved.');
    } catch (err: any) {
      showToast('error', 'Update Failed', err?.message || 'Could not update name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('error', 'Password Mismatch', 'New password and confirmation do not match.');
      return;
    }
    if (!hasLen || !hasLetter || !hasNumber) {
      showToast('error', 'Weak Password', 'Password must be at least 8 characters with both letters and numbers.');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', 'Password Changed', 'Please sign in again with your new password.');
      logout();
    } catch (err: any) {
      showToast('error', 'Update Failed', err?.message || 'Could not change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const pwdType = showPasswords ? 'text' : 'password';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={handleSaveName} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-primary-tint text-primary-dark flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Account Details</h3>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="customer-display-name" className="block text-xs font-semibold text-slate-700">Display Name</label>
          <input id="customer-display-name" type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLASS} />
        </div>

        <button
          type="submit"
          disabled={savingName}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold disabled:opacity-60 transition-colors"
        >
          <Save className="w-3.5 h-3.5" /> {savingName ? 'Saving...' : 'Save Name'}
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="bg-white rounded-xl border border-slate-200 p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary-tint text-primary-dark flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Change Password</h3>
              <p className="text-xs text-slate-500">Min 8 chars, letters &amp; numbers</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-primary-dark"
          >
            {showPasswords ? <><EyeOff className="w-3.5 h-3.5" /> Hide</> : <><Eye className="w-3.5 h-3.5" /> Show</>}
          </button>
        </div>

        <div>
          <label htmlFor="customer-current-pwd" className="sr-only">Current password</label>
          <input id="customer-current-pwd" type={pwdType} required autoComplete="current-password" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor="customer-new-pwd" className="sr-only">New password</label>
          <input id="customer-new-pwd" type={pwdType} required minLength={8} autoComplete="new-password" placeholder="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={INPUT_CLASS} />
        </div>
        <div>
          <label htmlFor="customer-confirm-pwd" className="sr-only">Confirm new password</label>
          <input id="customer-confirm-pwd" type={pwdType} required minLength={8} autoComplete="new-password" placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={INPUT_CLASS} />
        </div>

        {newPassword && (
          <div className="flex flex-wrap gap-3 text-xs">
            {[
              { ok: hasLen, label: '8+ chars' },
              { ok: hasLetter, label: 'Letters' },
              { ok: hasNumber, label: 'Numbers' },
              { ok: Boolean(confirmPassword) && newPassword === confirmPassword, label: 'Matches' },
            ].map((rule) => (
              <span key={rule.label} className={`inline-flex items-center gap-1 font-medium ${rule.ok ? 'text-primary-dark' : 'text-slate-600'}`}>
                <Check className="w-3 h-3" /> {rule.label}
              </span>
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={savingPassword || (Boolean(newPassword) && !passwordValid)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold disabled:opacity-60 transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> {savingPassword ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
};
