import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { User, Lock, Save, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { useNotification } from '../../context/NotificationContext.js';
import { authService } from '../../services/authService.js';
import { Button } from '../common/Button.js';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border border-zinc-300 bg-white text-zinc-900 focus:outline-none focus:border-zinc-900';

export const CustomerProfileCard: React.FC = () => {
  const { isAuthenticated, user, token, setSession } = useAuth();
  const { showToast } = useNotification();

  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user?.name]);

  if (!isAuthenticated || !user) {
    return (
      <div className="py-14 text-center rounded-xl border border-zinc-200 bg-white p-8 space-y-3">
        <User className="w-8 h-8 text-zinc-700 mx-auto" />
        <h3 className="text-sm font-bold text-zinc-900">Sign in to manage your account</h3>
        <NavLink
          to="/account/login"
          state={{ from: '/user?tab=profile' }}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs"
        >
          Sign In
        </NavLink>
      </div>
    );
  }

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingName(true);
    try {
      const updated = await authService.updateProfile(name.trim());
      if (token) {
        setSession(updated.email, token, {
          ...updated,
          lastLoginAt: updated.lastLoginAt ?? undefined,
        });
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
    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('success', 'Password Changed', 'Your password has been updated.');
    } catch (err: any) {
      showToast('error', 'Update Failed', err?.message || 'Could not change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form onSubmit={handleSaveName} className="bg-white rounded-xl border border-zinc-200 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-zinc-100 text-zinc-800 flex items-center justify-center">
            <User className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Account</h3>
            <p className="text-xs text-zinc-500">{user.email}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-zinc-700">Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <Button type="submit" size="sm" isLoading={savingName} className="bg-zinc-900 hover:bg-zinc-800">
          <Save className="w-3.5 h-3.5" /> Save
        </Button>
      </form>

      <form onSubmit={handleChangePassword} className="bg-white rounded-xl border border-zinc-200 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-zinc-100 text-zinc-800 flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Password</h3>
            <p className="text-xs text-zinc-500">Min 8 characters</p>
          </div>
        </div>

        <input
          type="password"
          required
          placeholder="Current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className={INPUT_CLASS}
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="New password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className={INPUT_CLASS}
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="Confirm password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={INPUT_CLASS}
        />

        <Button type="submit" size="sm" isLoading={savingPassword} className="bg-zinc-900 hover:bg-zinc-800">
          <CheckCircle2 className="w-3.5 h-3.5" /> Update Password
        </Button>
      </form>
    </div>
  );
};
