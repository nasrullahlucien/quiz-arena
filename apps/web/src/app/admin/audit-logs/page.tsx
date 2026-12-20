'use client';

import React, { useEffect, useState } from 'react';
import { StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/api';

interface AuditItem {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  reason: string | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditItem[]>([]);

  useEffect(() => {
    apiFetch<{ auditLogs: AuditItem[] }>('/api/audit-logs').then((r) =>
      setLogs(r.auditLogs),
    );
  }, []);

  return (
    <AdminShell title="Audit Logs (Append-Only)">
      <SurfaceCard level="surface" padding="none" className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="qa-tabular px-4 py-3 text-[var(--text-secondary)] whitespace-nowrap">
                  {new Date(l.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <span className="font-semibold text-[var(--text-primary)]">{l.actorName}</span>{' '}
                  <StatusBadge tone="neutral">{l.actorRole}</StatusBadge>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge tone="primary">{l.action}</StatusBadge>
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {l.entityType}
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {l.reason ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </SurfaceCard>
    </AdminShell>
  );
}
