'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, BarChart3, Trophy } from 'lucide-react';
import { Button, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch, API_BASE } from '@/lib/api';

interface ScoreReportSummary {
  competitionId: string;
  title: string;
  code: string;
  eventTitle: string;
  status: string;
  roundCount: number;
  teamCount: number;
  manualAdjustmentCount: number;
  telemetryCounts: {
    antiCheatEvents: number;
    connectivityEvents: number;
    sessionEvents: number;
  };
  leader: {
    teamCode: string;
    teamName: string;
    totalScore: number;
  } | null;
}

export default function ScoreReportsPage() {
  const [reports, setReports] = useState<ScoreReportSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ reports: ScoreReportSummary[] }>('/api/reports/scores')
      .then((res) => setReports(res.reports))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminShell title="Score Reports & Exports">
      {loading ? (
        <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
          Loading score reports...
        </div>
      ) : reports.length === 0 ? (
        <SurfaceCard level="surface" padding="lg" className="text-center space-y-3">
          <BarChart3 className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <div className="text-sm text-[var(--text-secondary)]">
            No competitions found yet. Create a competition to generate score reports.
          </div>
        </SurfaceCard>
      ) : (
        <div className="grid gap-4">
          {reports.map((rep) => (
            <SurfaceCard
              key={rep.competitionId}
              level="surface"
              padding="md"
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold">{rep.title}</h2>
                  <StatusBadge
                    tone={
                      rep.status === 'FINISHED'
                        ? 'success'
                        : rep.status === 'LIVE'
                          ? 'primary'
                          : 'neutral'
                    }
                  >
                    {rep.status}
                  </StatusBadge>
                  <span className="qa-tabular text-xs text-[var(--text-secondary)]">
                    Code: {rep.code}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {rep.eventTitle} • {rep.roundCount} Rounds • {rep.teamCount} Teams •{' '}
                  {rep.manualAdjustmentCount} Manual Adjustments
                </div>
                {rep.leader && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--status-warning-text)]">
                    <Trophy className="h-3.5 w-3.5 text-[var(--status-warning)]" />
                    Leader: {rep.leader.teamCode} ({rep.leader.teamName}) — {rep.leader.totalScore} pts
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/competitions/${rep.competitionId}/results`}>
                  <Button variant="primary" size="sm">
                    View Full Results
                  </Button>
                </Link>
                <a
                  href={`${API_BASE}/api/competitions/${rep.competitionId}/results/csv`}
                  download
                >
                  <Button variant="secondary" size="sm" leftIcon={<Download className="h-4 w-4" />}>
                    CSV
                  </Button>
                </a>
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
