'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Radio, ExternalLink, LogOut } from 'lucide-react';
import { Button, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface RefereeCompRow {
  id: string;
  title: string;
  code: string;
  status: string;
  readiness: {
    totalRounds: number;
    totalQuestions: number;
    totalTeams: number;
  };
}

export default function RefereeDashboardPage() {
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [competitions, setCompetitions] = useState<RefereeCompRow[]>([]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/admin/login?next=/referee');
      return;
    }
    if (user) {
      apiFetch<{ competitions: RefereeCompRow[] }>('/api/referee/competitions')
        .then((res) => setCompetitions(res.competitions))
        .catch(() => {});
    }
  }, [user, isLoading, router]);

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-xs font-bold text-white">
            QA
          </Link>
          <h1 className="text-base font-bold">Referee Dashboard</h1>
          {user && <StatusBadge tone="purple">{user.fullName}</StatusBadge>}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <LanguageSwitcher compact />
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={() => logout().then(() => router.replace('/admin/login'))}
          >
            Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
          Assigned Competitions ({competitions.length})
        </h2>
        {competitions.length === 0 ? (
          <SurfaceCard level="surface" padding="lg" className="text-center text-sm text-[var(--text-secondary)]">
            No competitions assigned yet. Ask an Admin to assign you in Competition Detail → Referees.
          </SurfaceCard>
        ) : (
          competitions.map((c) => (
            <SurfaceCard key={c.id} level="surface" padding="md">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold">{c.title}</span>
                    <span className="qa-tabular rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary-text)]">
                      {c.code}
                    </span>
                    <StatusBadge tone={c.status === 'LIVE' ? 'success' : 'primary'}>
                      {c.status}
                    </StatusBadge>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {c.readiness.totalRounds} Rounds • {c.readiness.totalQuestions} Questions •{' '}
                    {c.readiness.totalTeams} Teams
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/referee/${c.id}/live`}>
                    <Button variant="primary" size="sm" leftIcon={<Radio className="h-4 w-4" />}>
                      Open Live Console
                    </Button>
                  </Link>
                  <Link href={`/host/${c.id}`} target="_blank">
                    <Button variant="secondary" size="sm" leftIcon={<ExternalLink className="h-4 w-4" />}>
                      Launch Host Display
                    </Button>
                  </Link>
                </div>
              </div>
            </SurfaceCard>
          ))
        )}
      </main>
    </div>
  );
}
