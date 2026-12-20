'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, UserCheck, UserX } from 'lucide-react';
import type { RoleCode } from '@quiz-arena/shared';
import { Button, DrawerDialog, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch, ApiError } from '@/lib/api';

interface UserRow {
  id: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
  isActive: boolean;
  lastLoginAt: string | null;
}

export default function UsersManagementPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [roles, setRoles] = useState<RoleCode[]>(['REFEREE']);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<{ users: UserRow[] }>('/api/users');
    setUsers(res.users);
  }, []);

  useEffect(() => {
    void load().catch(() => {});
  }, [load]);

  const toggleRole = (role: RoleCode) => {
    setRoles((prev) =>
      prev.includes(role)
        ? prev.length > 1
          ? prev.filter((r) => r !== role)
          : prev
        : [...prev, role],
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({ email, fullName, password, roles }),
      });
      setEmail('');
      setFullName('');
      setPassword('');
      setRoles(['REFEREE']);
      setDrawerOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create user');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: UserRow) => {
    await apiFetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    await load();
  };

  return (
    <AdminShell
      title="User & Role Management (Super Admin)"
      requireSuperAdmin
      actions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setDrawerOpen(true)}
        >
          Add Staff User
        </Button>
      }
    >
      <SurfaceCard level="surface" padding="none" className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">{u.email}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {u.roles.map((r) => (
                      <StatusBadge
                        key={r}
                        tone={r === 'SUPER_ADMIN' ? 'purple' : r === 'ADMIN' ? 'primary' : 'success'}
                      >
                        {r}
                      </StatusBadge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge tone={u.isActive ? 'success' : 'danger'}>
                    {u.isActive ? 'Active' : 'Disabled'}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                    onClick={() => handleToggleActive(u)}
                  >
                    {u.isActive ? 'Disable' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SurfaceCard>

      <DrawerDialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Create Staff Account"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Password (min 6 chars) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Roles (Admin &amp; Referee can be combined)
            </label>
            <div className="flex flex-wrap gap-2">
              {(['SUPER_ADMIN', 'ADMIN', 'REFEREE'] as const).map((r) => (
                <label
                  key={r}
                  className="flex items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={roles.includes(r)}
                    onChange={() => toggleRole(r)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>
          </div>
          <Button type="submit" variant="primary" fullWidth isLoading={saving}>
            Create User
          </Button>
        </form>
      </DrawerDialog>
    </AdminShell>
  );
}
