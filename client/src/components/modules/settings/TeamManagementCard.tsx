import React, { useEffect, useState, useCallback } from 'react';
import { Card } from '../../common/Card.js';
import { Input } from '../../common/Input.js';
import { Select } from '../../common/Select.js';
import { Button } from '../../common/Button.js';
import { useAuth } from '../../../context/AuthContext.js';
import { useNotification } from '../../../context/NotificationContext.js';
import { authService, AdminProfile } from '../../../services/authService.js';
import { RefreshCw, UserPlus, Users } from 'lucide-react';

export interface TeamManagementCardProps {
  isSuperadmin: boolean;
}

export const TeamManagementCard: React.FC<TeamManagementCardProps> = ({ isSuperadmin }) => {
  const { register } = useAuth();
  const { showToast } = useNotification();
  const [users, setUsers] = useState<Array<AdminProfile & { isActive?: boolean }>>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'operator' | 'support' | 'superadmin'>('operator');
  const [creating, setCreating] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await authService.listStaffUsers());
    } catch {
      // Non-blocking if unreachable
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperadmin) return;
    setCreating(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, role });
      showToast('success', 'Staff Account Created', `${name.trim()} (${role}) can now sign in.`);
      setName('');
      setEmail('');
      setPassword('');
      loadUsers();
    } catch (err: any) {
      showToast('error', 'Failed to Create Staff', err?.response?.data?.error || err?.message || 'Unable to add staff.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card className="space-y-4 lg:col-span-2">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-[#f0faf9] text-[#0E8478]">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Team &amp; Staff Accounts</h3>
            <p className="text-[11px] text-slate-500">Active staff roles across admin portal operations</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          disabled={loading}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#0E8478]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {users.map((u) => (
          <div key={u.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">{u.name}</p>
              <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
            </div>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 border ${
              u.role === 'superadmin'
                ? 'bg-[#f0faf9] text-[#0E8478] border-[#0E8478]/25'
                : 'bg-white text-slate-700 border-slate-200'
            }`}>
              {u.role}
            </span>
          </div>
        ))}
      </div>

      {isSuperadmin && (
        <form onSubmit={handleCreate} className="pt-3 border-t border-slate-100 space-y-3">
          <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5 text-[#0E8478]" /> Provision New Staff Member
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" />
            <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@company.com" />
            <Input label="Temp Password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 chars, letters & numbers" />
            <Select
              label="Role"
              value={role}
              options={[
                { value: 'operator', label: 'Operator' },
                { value: 'support', label: 'Support' },
                { value: 'superadmin', label: 'Superadmin' },
              ]}
              onChange={(e) => setRole(e.target.value as any)}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" size="sm" isLoading={creating}>
              <UserPlus className="w-3.5 h-3.5" /> Add Staff Account
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
