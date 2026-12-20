'use client';

import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import { Button, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface SettingsState {
  organizationName: string;
  defaultHostDisconnectPolicy: 'AUTO_PAUSE' | 'NOTIFY_ONLY';
  defaultAntiCheatStrikeLimit: number;
  defaultLocale: 'th' | 'en';
}

export default function SystemSettingsPage() {
  const { isSuperAdmin } = useAuth();
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ settings: SettingsState }>('/api/settings').then((r) =>
      setSettings(r.settings),
    );
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiFetch('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      setMsg('System settings saved and logged in Audit Logs.');
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="System Settings">
      {settings && (
        <SurfaceCard level="surface" padding="lg" className="max-w-2xl space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Global Competition Defaults</h2>
            {!isSuperAdmin && (
              <StatusBadge tone="warning">Read-only (Super Admin required to edit)</StatusBadge>
            )}
          </div>
          {msg && (
            <div className="flex items-center gap-2 rounded-[8px] border border-[var(--status-success-border)] bg-[var(--status-success-soft)] p-3 text-xs text-[var(--status-success-text)]">
              <CheckCircle2 className="h-4 w-4" />
              <span>{msg}</span>
            </div>
          )}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Organization Name (Shown on Host Display)
              </label>
              <input
                disabled={!isSuperAdmin}
                value={settings.organizationName}
                onChange={(e) =>
                  setSettings({ ...settings, organizationName: e.target.value })
                }
                className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm disabled:opacity-60"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Default Host Disconnect Policy
                </label>
                <select
                  disabled={!isSuperAdmin}
                  value={settings.defaultHostDisconnectPolicy}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultHostDisconnectPolicy: e.target.value as 'AUTO_PAUSE' | 'NOTIFY_ONLY',
                    })
                  }
                  className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm disabled:opacity-60"
                >
                  <option value="AUTO_PAUSE">AUTO_PAUSE</option>
                  <option value="NOTIFY_ONLY">NOTIFY_ONLY</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Default Anti-Cheat Strike Lock Threshold
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  disabled={!isSuperAdmin}
                  value={settings.defaultAntiCheatStrikeLimit}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultAntiCheatStrikeLimit: Number(e.target.value) || 2,
                    })
                  }
                  className="qa-tabular w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm disabled:opacity-60"
                />
              </div>
            </div>
            {isSuperAdmin && (
              <Button
                type="submit"
                variant="primary"
                isLoading={saving}
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save Global Settings
              </Button>
            )}
          </form>
        </SurfaceCard>
      )}
    </AdminShell>
  );
}
