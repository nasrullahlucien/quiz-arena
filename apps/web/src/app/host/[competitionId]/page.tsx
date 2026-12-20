'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowUp, ArrowDown, Minus, CheckCircle2, Radio } from 'lucide-react';
import {
  StatusBadge,
  MathContentRenderer,
  ServerCountdownTimer,
} from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LiveHostDisplay } from '@/components/live/LiveHostDisplay';
import { useI18n } from '@/lib/i18n';
import {
  SAMPLE_ROUND1_QUESTION,
  SAMPLE_ROUND2_QUESTION,
  SAMPLE_LEADERBOARD,
} from '@/lib/preview-fixtures';

type HostDemoView =
  | 'SIMULTANEOUS'
  | 'REVEAL'
  | 'BUZZER_OPEN'
  | 'BUZZER_WINNER'
  | 'BUZZER_CORRECT'
  | 'LEADERBOARD';

export default function HostProjectorDisplayPage() {
  const params = useParams<{ competitionId: string }>();
  if (params.competitionId && params.competitionId !== 'demo') {
    return <LiveHostDisplay competitionId={params.competitionId} />;
  }
  return <HostProjectorDemoShell />;
}

function HostProjectorDemoShell() {
  const { t } = useI18n();
  const [view, setView] = useState<HostDemoView>('SIMULTANEOUS');
  const [showPreviewBar, setShowPreviewBar] = useState(true);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {showPreviewBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href="/"
              className="rounded bg-[var(--bg-elevated)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              ← QA
            </Link>
            <span className="text-[var(--text-secondary)] mr-1">M1 Preview:</span>
            {(
              [
                ['SIMULTANEOUS', 'H4 Quiz'],
                ['REVEAL', 'H6 Reveal'],
                ['BUZZER_OPEN', 'H5 Open'],
                ['BUZZER_WINNER', 'H5 Waiting'],
                ['BUZZER_CORRECT', 'H5 Judged'],
                ['LEADERBOARD', 'H7 Leaderboard'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setView(k)}
                className={[
                  'rounded-[6px] px-2.5 py-1 font-medium cursor-pointer',
                  view === k
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <LanguageSwitcher compact />
            <button
              type="button"
              onClick={() => setShowPreviewBar(false)}
              className="rounded bg-[var(--bg-elevated)] px-2.5 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Hide Bar
            </button>
          </div>
        </div>
      )}

      {/* Clean 16:9 Safe-Area Audience Stage */}
      <main
        className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-between p-6 sm:p-10 lg:p-14"
        onDoubleClick={() => setShowPreviewBar((s) => !s)}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] text-lg font-bold text-white">
              QA
            </span>
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
                {view === 'LEADERBOARD'
                  ? 'NATIONAL ACADEMIC FINALS 2026'
                  : view.startsWith('BUZZER')
                    ? 'ROUND 2 • BUZZER BATTLE'
                    : 'ROUND 1 • SIMULTANEOUS QUIZ'}
              </div>
              <div className="text-xl font-bold text-[var(--text-primary)]">
                {view === 'LEADERBOARD'
                  ? t.host.leaderboardTitle
                  : view.startsWith('BUZZER')
                    ? `Question ${SAMPLE_ROUND2_QUESTION.number} / ${SAMPLE_ROUND2_QUESTION.total}`
                    : `Question ${SAMPLE_ROUND1_QUESTION.number} / ${SAMPLE_ROUND1_QUESTION.total}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {view !== 'LEADERBOARD' && (
              <StatusBadge tone="purple" className="px-4 py-2 text-sm">
                +{view.startsWith('BUZZER') ? SAMPLE_ROUND2_QUESTION.points : SAMPLE_ROUND1_QUESTION.points} PTS
              </StatusBadge>
            )}
            {view === 'SIMULTANEOUS' && (
              <ServerCountdownTimer
                remainingSec={24}
                totalSec={45}
                variant="host"
              />
            )}
          </div>
        </div>

        <div className="my-8 flex-1 flex flex-col justify-center">
          {(view === 'SIMULTANEOUS' || view === 'REVEAL') && (
            <div className="space-y-8">
              <div
                className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 leading-relaxed text-[var(--text-primary)]"
                style={{ fontSize: 'clamp(1.5rem, 1rem + 1.5vw, 2.5rem)' }}
              >
                <MathContentRenderer content={SAMPLE_ROUND1_QUESTION.prompt} />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {SAMPLE_ROUND1_QUESTION.options.map((opt) => {
                  const isCorrect =
                    view === 'REVEAL' &&
                    opt.key === SAMPLE_ROUND1_QUESTION.correctKey;
                  const isDimmed =
                    view === 'REVEAL' &&
                    opt.key !== SAMPLE_ROUND1_QUESTION.correctKey;

                  return (
                    <div
                      key={opt.key}
                      className={[
                        'flex items-center justify-between gap-4 rounded-[14px] border p-5 transition-opacity duration-200',
                        isCorrect
                          ? 'border-[var(--status-success)] bg-[var(--status-success-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]',
                        isDimmed ? 'opacity-45' : 'opacity-100',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={[
                            'flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] text-xl font-bold',
                            isCorrect
                              ? 'bg-[var(--status-success)] text-[var(--status-success-fg)]'
                              : 'bg-[var(--bg-surface)] text-[var(--accent-primary-text)]',
                          ].join(' ')}
                        >
                          {opt.key}
                        </span>
                        <span
                          className="font-medium"
                          style={{ fontSize: 'clamp(1.25rem, 1rem + 1vw, 2rem)' }}
                        >
                          <MathContentRenderer content={opt.text} />
                        </span>
                      </div>
                      {isCorrect && (
                        <CheckCircle2
                          className="h-8 w-8 shrink-0 text-[var(--status-success)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view.startsWith('BUZZER') && (
            <div className="space-y-8">
              <div
                className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center leading-relaxed text-[var(--text-primary)]"
                style={{ fontSize: 'clamp(1.5rem, 1rem + 1.5vw, 2.5rem)' }}
              >
                <MathContentRenderer content={SAMPLE_ROUND2_QUESTION.prompt} />
              </div>

              {view === 'BUZZER_OPEN' && (
                <div className="flex items-center justify-center gap-4 rounded-[16px] border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] p-8">
                  <Radio className="h-10 w-10 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span
                    className="font-bold tracking-wide text-[var(--text-primary)]"
                    style={{ fontSize: 'clamp(1.75rem, 1.2rem + 1.5vw, 3rem)' }}
                  >
                    {t.host.buzzerOpen}
                  </span>
                </div>
              )}

              {view === 'BUZZER_WINNER' && (
                <div className="rounded-[16px] border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
                  <StatusBadge tone="warning" className="px-4 py-1.5 text-sm">
                    {t.host.waitingForAnswer}
                  </StatusBadge>
                  <div
                    className="font-bold text-[var(--text-primary)]"
                    style={{ fontSize: 'clamp(2.25rem, 1.5rem + 2vw, 4rem)' }}
                  >
                    Quantum Minds
                  </div>
                  <div className="text-lg text-[var(--text-secondary)]">Triam Udom</div>
                </div>
              )}

              {view === 'BUZZER_CORRECT' && (
                <div className="rounded-[16px] border-2 border-[var(--status-success)] bg-[var(--status-success-soft)] p-8 text-center space-y-3">
                  <div className="inline-flex items-center gap-2 text-2xl font-bold text-[var(--status-success-text)]">
                    <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                    <span>{t.host.correctResult} • +20 PTS</span>
                  </div>
                  <div
                    className="font-bold text-[var(--text-primary)]"
                    style={{ fontSize: 'clamp(2rem, 1.4rem + 1.8vw, 3.5rem)' }}
                  >
                    Quantum Minds
                  </div>
                  <div className="qa-tabular text-xl font-semibold text-[var(--text-secondary)]">
                    Total Score: <span className="text-[var(--text-primary)]">210</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {view === 'LEADERBOARD' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {SAMPLE_LEADERBOARD.slice(0, 3).map((team) => (
                  <div
                    key={team.teamName}
                    className={[
                      'rounded-[14px] border bg-[var(--bg-surface)] p-5',
                      team.rank === 1
                        ? 'border-t-4 border-[var(--border-subtle)] border-t-[var(--status-warning)]'
                        : 'border-t-2 border-[var(--border-subtle)] border-t-[var(--accent-primary)]',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between">
                      <span className="qa-tabular text-2xl font-bold text-[var(--status-warning-text)]">
                        #{team.rank}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {team.institution}
                      </span>
                    </div>
                    <div className="mt-2 truncate text-xl font-bold text-[var(--text-primary)]">
                      {team.teamName}
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="qa-tabular text-4xl font-bold text-[var(--text-primary)]">
                        {team.total}
                      </span>
                      <span className="qa-tabular text-xs text-[var(--text-secondary)]">
                        {t.host.round1}: {team.r1} • {t.host.round2}: {team.r2}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <table className="w-full text-left">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-5 py-3.5">#</th>
                      <th className="px-3 py-3.5">Δ</th>
                      <th className="px-5 py-3.5">Team</th>
                      <th className="px-4 py-3.5 text-right">{t.host.round1}</th>
                      <th className="px-4 py-3.5 text-right">{t.host.round2}</th>
                      <th className="px-5 py-3.5 text-right">{t.host.overall}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-lg">
                    {SAMPLE_LEADERBOARD.map((row) => (
                      <tr key={row.teamName} className="h-14">
                        <td className="qa-tabular px-5 font-bold text-[var(--text-primary)]">
                          {row.rank}
                        </td>
                        <td className="px-3 text-sm font-semibold">
                          {row.delta > 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[var(--status-success-text)]">
                              <ArrowUp className="h-4 w-4" aria-hidden="true" />
                              +{row.delta}
                            </span>
                          ) : row.delta < 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[var(--status-danger-text)]">
                              <ArrowDown className="h-4 w-4" aria-hidden="true" />
                              {row.delta}
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[var(--text-secondary)]">
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                        </td>
                        <td className="px-5 font-semibold text-[var(--text-primary)]">
                          {row.teamName}{' '}
                          <span className="ml-2 text-sm font-normal text-[var(--text-secondary)]">
                            {row.institution}
                          </span>
                        </td>
                        <td className="qa-tabular px-4 text-right text-[var(--text-secondary)]">
                          {row.r1}
                        </td>
                        <td className="qa-tabular px-4 text-right text-[var(--text-secondary)]">
                          {row.r2}
                        </td>
                        <td className="qa-tabular px-5 text-right text-2xl font-bold text-[var(--text-primary)]">
                          {row.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-secondary)]">
          <span>QUIZ ARENA • Audience Stage Display</span>
          {view === 'SIMULTANEOUS' && (
            <span className="qa-tabular font-semibold text-[var(--text-primary)]">
              {t.host.submittedCount}: 14 / 20 {t.host.teamsUnit}
            </span>
          )}
          {view === 'REVEAL' && (
            <span className="inline-flex items-center gap-1.5 text-[var(--status-success-text)]">
              <MathContentRenderer content={SAMPLE_ROUND1_QUESTION.explanation} />
            </span>
          )}
        </div>
      </main>
    </div>
  );
}
