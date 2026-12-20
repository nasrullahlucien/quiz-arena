'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Radio,
  Plus,
  ExternalLink,
  BookOpen,
  Layers,
  ScrollText,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { Button, SurfaceCard, StatusBadge } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface DashboardData {
  statusCounts: {
    LIVE: number;
    PAUSED: number;
    READY: number;
    DRAFT: number;
    FINISHED: number;
  };
  totals: {
    events: number;
    questions: number;
    questionSets: number;
    competitions: number;
  };
  liveCompetitions: Array<{
    id: string;
    title: string;
    code: string;
    status: string;
    eventTitle: string;
    readiness: { totalRounds: number; totalQuestions: number; totalTeams: number };
  }>;
  upcomingCompetitions: Array<{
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
    };
  }>;
  recentActivities: Array<{
    id: string;
    actorName: string;
    actorRole: string;
    action: string;
    entityType: string;
    createdAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const { t, locale } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>('/api/admin/dashboard')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const statusCards = data
    ? [
        { label: 'LIVE', count: data.statusCounts.LIVE, tone: 'success' as const },
        { label: 'PAUSED', count: data.statusCounts.PAUSED, tone: 'warning' as const },
        { label: 'READY', count: data.statusCounts.READY, tone: 'primary' as const },
        { label: 'DRAFT', count: data.statusCounts.DRAFT, tone: 'neutral' as const },
        { label: 'FINISHED', count: data.statusCounts.FINISHED, tone: 'purple' as const },
      ]
    : [];

  return (
    <AdminShell
      title={t.surfaces.admin}
      actions={
        <Link href="/admin/competitions/new">
          <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
            {locale === 'th' ? 'สร้างการแข่งขัน' : 'New Competition'}
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {error && (
          <SurfaceCard level="surface" padding="md" className="border-[var(--status-danger-border)] text-sm text-[var(--status-danger-text)]">
            {error}
          </SurfaceCard>
        )}

        {!data && !error && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-20 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse"
              />
            ))}
          </div>
        )}

        {data && (
          <>
            {/* 1. Live Competitions Priority Strip */}
            {data.liveCompetitions.length > 0 && (
              <div className="space-y-3">
                {data.liveCompetitions.map((comp) => (
                  <SurfaceCard
                    key={comp.id}
                    level="surface"
                    padding="md"
                    className="border-[var(--status-success-border)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            tone={comp.status === 'PAUSED' ? 'warning' : 'success'}
                            icon={comp.status === 'PAUSED' ? 'paused' : 'live'}
                          >
                            {comp.status}
                          </StatusBadge>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {comp.eventTitle} • Code: {comp.code} • {comp.readiness.totalRounds} Rounds • {comp.readiness.totalTeams} Teams
                          </span>
                        </div>
                        <h2 className="text-base font-semibold">{comp.title}</h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/referee/${comp.id}/live`}>
                          <Button variant="primary" size="md" leftIcon={<Radio className="h-4 w-4" />}>
                            {t.admin.openReferee}
                          </Button>
                        </Link>
                        <Link href={`/host/${comp.id}`}>
                          <Button variant="secondary" size="md" leftIcon={<ExternalLink className="h-4 w-4" />}>
                            {t.admin.openHost}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            )}

            {/* 2. Competition Status Overview */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {statusCards.map((st) => (
                <Link key={st.label} href={`/admin/competitions?status=${st.label}`}>
                  <SurfaceCard
                    level="surface"
                    padding="sm"
                    className="hover:border-[var(--accent-primary)] transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                      <span className="qa-tabular text-2xl font-bold text-[var(--text-primary)]">
                        {st.count}
                      </span>
                    </div>
                  </SurfaceCard>
                </Link>
              ))}
            </section>

            {/* 3. Main Operational Grid */}
            <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Upcoming Competitions */}
              <SurfaceCard level="surface" padding="md" className="space-y-4 xl:col-span-8">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">{t.admin.upcoming}</h2>
                  <Link
                    href="/admin/competitions"
                    className="text-xs font-medium text-[var(--accent-primary-text)] hover:underline"
                  >
                    {locale === 'th' ? 'ดูทั้งหมด →' : 'View all →'}
                  </Link>
                </div>

                {data.upcomingCompetitions.length === 0 ? (
                  <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-8 text-center space-y-3">
                    <p className="text-sm text-[var(--text-secondary)]">
                      {locale === 'th'
                        ? 'ยังไม่มีการแข่งขันที่สร้างไว้ เริ่มสร้างการแข่งขันแรกด้วย Wizard 5 ขั้นตอน'
                        : 'No competitions yet. Launch the 5-Step Wizard to configure your first competition.'}
                    </p>
                    <Link href="/admin/competitions/new">
                      <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                        {locale === 'th' ? 'สร้างการแข่งขันใหม่' : 'Create Competition Wizard'}
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {data.upcomingCompetitions.map((c) => (
                      <Link
                        key={c.id}
                        href={`/admin/competitions/${c.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-90"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-[var(--text-primary)]">
                              {c.title}
                            </span>
                            <span className="qa-tabular rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary-text)]">
                              {c.code}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {c.eventTitle} • {c.readiness.totalRounds} Rounds • {c.readiness.totalQuestions} Questions • {c.readiness.totalTeams} Teams
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {c.readiness.isReady ? (
                            <StatusBadge tone="success" icon="success">
                              Ready
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="warning" icon="warning">
                              {c.readiness.issues.length} Pending
                            </StatusBadge>
                          )}
                          <StatusBadge tone={c.status === 'READY' ? 'primary' : 'neutral'}>
                            {c.status}
                          </StatusBadge>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </SurfaceCard>

              {/* Quick Actions + Recent Activities */}
              <div className="space-y-4 xl:col-span-4">
                <SurfaceCard level="surface" padding="md" className="space-y-3">
                  <h2 className="text-base font-semibold">{t.admin.quickActions}</h2>
                  <div className="grid grid-cols-1 gap-2">
                    <Link href="/admin/competitions/new">
                      <Button variant="primary" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
                        {locale === 'th' ? 'สร้างการแข่งขัน (5-Step Wizard)' : 'Create Competition Wizard'}
                      </Button>
                    </Link>
                    <Link href="/admin/questions/new">
                      <Button variant="secondary" fullWidth leftIcon={<BookOpen className="h-4 w-4" />}>
                        {locale === 'th' ? 'เพิ่มข้อสอบใหม่ (LaTeX)' : 'New Question (LaTeX Editor)'}
                      </Button>
                    </Link>
                    <Link href="/admin/question-sets">
                      <Button variant="secondary" fullWidth leftIcon={<Layers className="h-4 w-4" />}>
                        {locale === 'th' ? `ชุดข้อสอบ (${data.totals.questionSets})` : `Question Sets (${data.totals.questionSets})`}
                      </Button>
                    </Link>
                    <Link href="/admin/audit-logs">
                      <Button variant="ghost" fullWidth leftIcon={<ScrollText className="h-4 w-4" />}>
                        {t.adminNav.audit}
                      </Button>
                    </Link>
                  </div>
                </SurfaceCard>

                <SurfaceCard level="surface" padding="md" className="space-y-3">
                  <h2 className="text-base font-semibold">{t.admin.recentActivities}</h2>
                  {data.recentActivities.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">No recent activities.</p>
                  ) : (
                    <ul className="space-y-2.5 text-xs">
                      {data.recentActivities.slice(0, 6).map((log) => (
                        <li key={log.id} className="flex items-start gap-2">
                          {log.action.includes('CREATED') ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-[var(--status-success)] shrink-0" />
                          ) : log.action.includes('LOCK') ? (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 text-[var(--status-warning)] shrink-0" />
                          ) : (
                            <Clock className="mt-0.5 h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {log.action}
                            </span>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {log.actorName} ({log.actorRole}) • {new Date(log.createdAt).toLocaleTimeString()}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </SurfaceCard>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
