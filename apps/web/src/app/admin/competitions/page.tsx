'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Radio, ExternalLink, ArrowRight } from 'lucide-react';
import { Button, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/api';

interface CompRow {
  id: string;
  title: string;
  code: string;
  status: string;
  eventTitle: string;
  readiness: {
    isReady: boolean;
    issues: string[];
    totalRounds: number;
    totalQuestions: number;
    totalTeams: number;
    totalReferees: number;
  };
}

export default function CompetitionsListPage() {
  const [competitions, setCompetitions] = useState<CompRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    apiFetch<{ competitions: CompRow[] }>('/api/competitions').then((res) =>
      setCompetitions(res.competitions),
    );
  }, []);

  const filtered =
    statusFilter === 'ALL'
      ? competitions
      : competitions.filter((c) => c.status === statusFilter);

  return (
    <AdminShell
      title="Competitions"
      actions={
        <Link href="/admin/competitions/new">
          <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
            5-Step Setup Wizard
          </Button>
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'LIVE', 'PAUSED', 'READY', 'DRAFT', 'FINISHED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={[
                'rounded-[8px] border px-3 py-1.5 text-xs font-semibold cursor-pointer',
                statusFilter === st
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
              ].join(' ')}
            >
              {st}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <SurfaceCard level="surface" padding="lg" className="text-center space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">
              No competitions found in this status.
            </p>
            <Link href="/admin/competitions/new">
              <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                Create Competition
              </Button>
            </Link>
          </SurfaceCard>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <SurfaceCard key={c.id} level="surface" padding="md">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/competitions/${c.id}`}
                        className="text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-primary-text)]"
                      >
                        {c.title}
                      </Link>
                      <span className="qa-tabular rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary-text)]">
                        {c.code}
                      </span>
                      <StatusBadge
                        tone={
                          c.status === 'LIVE'
                            ? 'success'
                            : c.status === 'READY'
                              ? 'primary'
                              : c.status === 'PAUSED'
                                ? 'warning'
                                : 'neutral'
                        }
                      >
                        {c.status}
                      </StatusBadge>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {c.eventTitle} • {c.readiness.totalRounds} Rounds •{' '}
                      {c.readiness.totalQuestions} Snapshots • {c.readiness.totalTeams} Teams •{' '}
                      {c.readiness.totalReferees} Referees
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/competitions/${c.id}`}>
                      <Button variant="secondary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                        Configure
                      </Button>
                    </Link>
                    <Link href={`/referee/${c.id}/live`}>
                      <Button variant="ghost" size="sm" leftIcon={<Radio className="h-3.5 w-3.5" />}>
                        Referee
                      </Button>
                    </Link>
                    <Link href={`/host/${c.id}`}>
                      <Button variant="ghost" size="sm" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                        Host
                      </Button>
                    </Link>
                  </div>
                </div>
              </SurfaceCard>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
