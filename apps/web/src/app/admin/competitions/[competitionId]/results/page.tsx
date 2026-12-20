'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Download, Printer, Trophy, ArrowLeft, SlidersHorizontal } from 'lucide-react';
import {
  Button,
  MathContentRenderer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch, API_BASE } from '@/lib/api';

interface CompetitionResultsData {
  competition: {
    id: string;
    title: string;
    code: string;
    status: string;
    eventTitle: string;
    startedAt: string | null;
    finishedAt: string | null;
  };
  rounds: Array<{
    id: string;
    orderIndex: number;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
  }>;
  rankings: Array<{
    rank: number;
    teamId: string;
    teamCode: string;
    teamName: string;
    institution: string;
    totalScore: number;
    roundScores: Record<string, number>;
    correctCount: number;
    wrongCount: number;
    unansweredCount: number;
    avgResponseTimeMs: number | null;
    manualAdjustmentDelta: number;
  }>;
  roundsBreakdown: Array<{
    id: string;
    orderIndex: number;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
    questions: Array<{
      id: string;
      questionNumber: number;
      snapshotPrompt: string;
      snapshotCorrectKey: string | null;
      snapshotReferenceAnswer: string | null;
      status: string;
      answers: Array<{
        teamId: string;
        teamCode: string;
        teamName: string;
        selectedOptionKey: string | null;
        status: string;
        isCorrect: boolean | null;
        pointsAwarded: number | null;
        responseTimeMs: number | null;
      }>;
      buzzerCycles: Array<{
        id: string;
        cycleNumber: number;
        status: string;
        winnerTeamCode: string | null;
        winnerTeamName: string | null;
        judgmentResult: string | null;
        judgmentReason: string | null;
        pointsAwarded: number | null;
        judgedByName: string | null;
        judgedAt: string | null;
      }>;
    }>;
  }>;
  manualAdjustments: Array<{
    id: string;
    teamCode: string;
    teamName: string;
    deltaPoints: number;
    balanceAfter: number;
    reason: string | null;
    actorName: string;
    createdAt: string;
  }>;
  telemetryCounts: {
    antiCheatEvents: number;
    connectivityEvents: number;
    sessionEvents: number;
  };
}

export default function CompetitionResultsPage() {
  const params = useParams<{ competitionId: string }>();
  const [data, setData] = useState<CompetitionResultsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.competitionId) return;
    apiFetch<CompetitionResultsData>(`/api/competitions/${params.competitionId}/results`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [params.competitionId]);

  const csvUrl = `${API_BASE}/api/competitions/${params.competitionId}/results/csv`;

  return (
    <AdminShell
      title={data ? `Results: ${data.competition.title}` : 'Competition Results'}
      actions={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Link href={`/admin/competitions/${params.competitionId}`}>
            <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Detail
            </Button>
          </Link>
          <a href={csvUrl} download>
            <Button variant="primary" size="sm" leftIcon={<Download className="h-4 w-4" />}>
              Export CSV
            </Button>
          </a>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
          >
            Print Report
          </Button>
        </div>
      }
    >
      {error && (
        <div className="rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-4 text-sm text-[var(--status-danger-text)]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {/* Header Meta */}
          <SurfaceCard level="surface" padding="md" className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[var(--text-secondary)]">
                {data.competition.eventTitle} • Code: {data.competition.code}
              </div>
              <h2 className="mt-0.5 text-lg font-bold">{data.competition.title}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={data.competition.status === 'FINISHED' ? 'success' : 'primary'}>
                {data.competition.status}
              </StatusBadge>
              <StatusBadge tone="neutral">
                Anti-Cheat: {data.telemetryCounts.antiCheatEvents}
              </StatusBadge>
              <StatusBadge tone="neutral">
                Connectivity: {data.telemetryCounts.connectivityEvents}
              </StatusBadge>
              <StatusBadge tone="neutral">
                Sessions: {data.telemetryCounts.sessionEvents}
              </StatusBadge>
            </div>
          </SurfaceCard>

          {/* Top 3 Podium */}
          {data.rankings.length > 0 && (
            <div className="grid gap-4 md:grid-cols-3">
              {data.rankings.slice(0, 3).map((tm) => (
                <SurfaceCard
                  key={tm.teamId}
                  level="elevated"
                  padding="md"
                  className={
                    tm.rank === 1
                      ? 'border-[var(--status-warning)]'
                      : 'border-[var(--border-subtle)]'
                  }
                >
                  <div className="flex items-center justify-between">
                    <StatusBadge tone={tm.rank === 1 ? 'warning' : 'primary'}>
                      <Trophy className="h-3.5 w-3.5 mr-1 inline" />
                      Rank #{tm.rank}
                    </StatusBadge>
                    <span className="qa-tabular text-2xl font-bold">{tm.totalScore} pts</span>
                  </div>
                  <div className="mt-3 text-base font-bold">
                    {tm.teamCode} • {tm.teamName}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {tm.institution || '—'}
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}

          {/* Full Ranking Table */}
          <SurfaceCard level="surface" padding="md" className="space-y-3 overflow-x-auto">
            <h3 className="text-sm font-bold">Full Ranking &amp; Round Breakdown</h3>
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-3">Rank</th>
                  <th className="py-2 pr-3">Team</th>
                  {data.rounds.map((r) => (
                    <th key={r.id} className="py-2 pr-3 text-right">
                      R{r.orderIndex + 1}
                    </th>
                  ))}
                  <th className="py-2 pr-3 text-right">Correct</th>
                  <th className="py-2 pr-3 text-right">Wrong</th>
                  <th className="py-2 pr-3 text-right">Manual Adj.</th>
                  <th className="py-2 pr-3 text-right">Avg Time</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.rankings.map((row) => (
                  <tr
                    key={row.teamId}
                    className="border-b border-[var(--border-subtle)]/60"
                  >
                    <td className="qa-tabular py-2.5 pr-3 font-bold">#{row.rank}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">
                        {row.teamCode} • {row.teamName}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {row.institution}
                      </div>
                    </td>
                    {data.rounds.map((r) => (
                      <td key={r.id} className="qa-tabular py-2.5 pr-3 text-right">
                        {row.roundScores[r.id] ?? 0}
                      </td>
                    ))}
                    <td className="qa-tabular py-2.5 pr-3 text-right text-[var(--status-success-text)]">
                      {row.correctCount}
                    </td>
                    <td className="qa-tabular py-2.5 pr-3 text-right text-[var(--status-danger-text)]">
                      {row.wrongCount}
                    </td>
                    <td className="qa-tabular py-2.5 pr-3 text-right">
                      {row.manualAdjustmentDelta === 0
                        ? '—'
                        : `${row.manualAdjustmentDelta > 0 ? '+' : ''}${row.manualAdjustmentDelta}`}
                    </td>
                    <td className="qa-tabular py-2.5 pr-3 text-right text-[var(--text-secondary)]">
                      {row.avgResponseTimeMs !== null
                        ? `${(row.avgResponseTimeMs / 1000).toFixed(2)}s`
                        : '—'}
                    </td>
                    <td className="qa-tabular py-2.5 text-right text-sm font-bold">
                      {row.totalScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SurfaceCard>

          {/* Manual Score Adjustments Audit */}
          {data.manualAdjustments.length > 0 && (
            <SurfaceCard level="surface" padding="md" className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <SlidersHorizontal className="h-4 w-4 text-[var(--accent-primary)]" />
                Manual Score Adjustments ({data.manualAdjustments.length})
              </div>
              <div className="space-y-2 text-xs">
                {data.manualAdjustments.map((adj) => (
                  <div
                    key={adj.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                  >
                    <div>
                      <span className="font-semibold">
                        {adj.teamCode} • {adj.teamName}
                      </span>{' '}
                      <span className="text-[var(--text-secondary)]">
                        — {adj.reason} (by {adj.actorName})
                      </span>
                    </div>
                    <StatusBadge tone={adj.deltaPoints >= 0 ? 'success' : 'danger'}>
                      {adj.deltaPoints >= 0 ? `+${adj.deltaPoints}` : adj.deltaPoints} pts (Bal: {adj.balanceAfter})
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          )}

          {/* Per-Question Breakdown */}
          {data.roundsBreakdown.map((round) => (
            <SurfaceCard key={round.id} level="surface" padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  Round {round.orderIndex + 1}: {round.title}
                </h3>
                <StatusBadge tone="primary">{round.format}</StatusBadge>
              </div>
              <div className="space-y-3">
                {round.questions.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--accent-primary-text)]">
                        Q{String(q.questionNumber).padStart(2, '0')}
                      </span>
                      <StatusBadge tone="neutral">{q.status}</StatusBadge>
                    </div>
                    <div className="text-sm">
                      <MathContentRenderer content={q.snapshotPrompt} />
                    </div>
                    {round.format === 'SIMULTANEOUS_QUIZ' ? (
                      <div className="flex flex-wrap gap-2 text-xs">
                        {q.answers.length === 0 ? (
                          <span className="text-[var(--text-muted)]">No answers recorded.</span>
                        ) : (
                          q.answers.map((a) => (
                            <StatusBadge
                              key={a.teamId}
                              tone={
                                a.isCorrect === true
                                  ? 'success'
                                  : a.isCorrect === false
                                    ? 'danger'
                                    : 'neutral'
                              }
                            >
                              {a.teamCode}: {a.selectedOptionKey ?? '—'}
                              {a.pointsAwarded !== null
                                ? ` (${a.pointsAwarded >= 0 ? '+' : ''}${a.pointsAwarded})`
                                : ''}
                            </StatusBadge>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1 text-xs">
                        {q.buzzerCycles.length === 0 ? (
                          <span className="text-[var(--text-muted)]">No buzzer cycles recorded.</span>
                        ) : (
                          q.buzzerCycles.map((c) => (
                            <div
                              key={c.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] bg-[var(--bg-surface)] px-2.5 py-1.5"
                            >
                              <span>
                                Cycle #{c.cycleNumber}:{' '}
                                <strong>{c.winnerTeamName ?? 'No winner'}</strong>
                                {c.judgedByName ? ` • Judged by ${c.judgedByName}` : ''}
                              </span>
                              <StatusBadge
                                tone={
                                  c.judgmentResult === 'CORRECT'
                                    ? 'success'
                                    : c.judgmentResult === 'INCORRECT'
                                      ? 'danger'
                                      : 'neutral'
                                }
                              >
                                {c.judgmentResult ?? c.status}
                                {c.pointsAwarded !== null
                                  ? ` (${c.pointsAwarded >= 0 ? '+' : ''}${c.pointsAwarded})`
                                  : ''}
                              </StatusBadge>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </SurfaceCard>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
