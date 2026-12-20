'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Minus,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Trophy,
  Users,
  Clock,
  Radio,
} from 'lucide-react';
import { SERVER_EVENTS, type LivePhase } from '@quiz-arena/shared';
import {
  MathContentRenderer,
  ServerCountdownTimer,
  StatusBadge,
} from '@quiz-arena/ui';
import { createArenaSocket, useSyncedRemainingSec } from '@/lib/socket';
import { apiFetch } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface HostLiveState {
  serverTimeMs: number;
  competition: { id: string; title: string; code: string; status: string };
  phase: LivePhase;
  isPaused: boolean;
  pauseReason: string | null;
  timerEndsAt: string | null;
  timerRemainingMs: number | null;
  currentRound: {
    id: string;
    orderIndex: number;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
    defaultTimeLimitSec: number;
    defaultCorrectPoints: number;
    defaultWrongPoints: number;
    totalQuestions: number;
  } | null;
  currentQuestion: {
    id: string;
    questionNumber: number;
    totalQuestionsInRound: number;
    prompt: string;
    mediaUrl: string | null;
    questionType: string;
    options: Array<{ key: string; text: string }>;
    points: number;
    timeLimitSec: number;
    correctOptionKey: string | null;
    referenceAnswer: string | null;
    explanation: string | null;
  } | null;
  buzzerState: {
    cycleNumber: number;
    status: string;
    hostStatus: 'BUZZER_OPEN' | 'WAITING_FOR_ANSWER' | 'BUZZER_CLOSED';
    winnerTeamName: string | null;
    winnerInstitution: string | null;
    winnerNewTotalScore: number | null;
    judgmentResult: 'CORRECT' | 'INCORRECT' | null;
    pointsAwarded: number | null;
  } | null;
  submissionProgress: {
    submittedCount: number;
    totalActiveTeams: number;
    optionStats: Record<string, number> | null;
  };
  connectedTeams: Array<{
    id: string;
    teamCode: string;
    teamName: string;
    institution: string;
    isOnline: boolean;
  }>;
  roundsSummary: Array<{ id: string; title: string; orderIndex: number }>;
  leaderboard: {
    overallRankings: Array<{
      rank: number;
      delta: number;
      teamId: string;
      teamCode: string;
      teamName: string;
      institution: string;
      totalScore: number;
      roundScores: Record<string, number>;
    }>;
  };
}

export function LiveHostDisplay({ competitionId }: { competitionId: string }) {
  const { t } = useI18n();
  const [state, setState] = useState<HostLiveState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<HostLiveState>(`/api/live/${competitionId}/host-state`)
      .then((initial) => {
        setClockOffsetMs(initial.serverTimeMs - Date.now());
        setState(initial);
      })
      .catch((err) => setError(err.message));

    const socket = createArenaSocket({ role: 'host', competitionId });
    socket.on(SERVER_EVENTS.STATE_SYNC, (next: HostLiveState) => {
      if (typeof next.serverTimeMs === 'number') {
        setClockOffsetMs(next.serverTimeMs - Date.now());
      }
      setState(next);
    });
    return () => {
      socket.disconnect();
    };
  }, [competitionId]);

  const remainingSec = useSyncedRemainingSec({
    phase: state?.phase ?? 'WAITING',
    isPaused: state?.isPaused ?? false,
    timerEndsAt: state?.timerEndsAt,
    timerRemainingMs: state?.timerRemainingMs,
    defaultDurationSec: state?.currentQuestion?.timeLimitSec ?? 30,
    clockOffsetMs,
  });

  if (error) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] p-8 text-center text-[var(--status-danger-text)]">
        Host Display Error: {error} (Please sign in as Admin or assigned Referee)
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
        Connecting to QUIZ ARENA Stage Display...
      </div>
    );
  }

  const question = state.currentQuestion;
  const isRevealed = state.phase === 'ANSWER_REVEALED';
  const onlineCount = state.connectedTeams.filter((tm) => tm.isOnline).length;

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Paused Overlay */}
      {state.isPaused && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-sm p-8">
          <div className="rounded-[20px] border-2 border-[var(--status-warning)] bg-[var(--bg-surface)] px-12 py-10 text-center space-y-3">
            <PauseCircle className="mx-auto h-16 w-16 text-[var(--status-warning)]" />
            <div className="text-4xl font-bold">COMPETITION PAUSED</div>
            <p className="text-lg text-[var(--text-secondary)]">
              {state.pauseReason || 'Please wait for the referee to resume'}
            </p>
          </div>
        </div>
      )}

      {/* Clean 16:9 Safe-Area Audience Stage — ZERO Admin/Referee Controls */}
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-between p-6 sm:p-10 lg:p-14">
        {/* Top Stage Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] text-lg font-bold text-white">
              QA
            </span>
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
                {state.competition.title}
              </div>
              <div className="text-xl font-bold">
                {state.phase === 'WAITING'
                  ? `JOIN CODE: ${state.competition.code}`
                  : state.phase === 'LEADERBOARD' || state.phase === 'FINISHED'
                    ? t.host.leaderboardTitle
                    : state.currentRound?.title ?? state.competition.title}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {question &&
              (state.phase === 'QUESTION_DISPLAYED' ||
                state.phase === 'TIMER_RUNNING' ||
                state.phase === 'TIMER_FINISHED' ||
                state.phase === 'ANSWER_REVEALED') && (
                <>
                  <StatusBadge tone="primary" className="px-4 py-2 text-sm">
                    Q {question.questionNumber} / {question.totalQuestionsInRound}
                  </StatusBadge>
                  <StatusBadge tone="purple" className="px-4 py-2 text-sm">
                    +{question.points} PTS
                  </StatusBadge>
                </>
              )}
            {(state.phase === 'TIMER_RUNNING' || state.phase === 'TIMER_FINISHED') &&
              question && (
                <ServerCountdownTimer
                  remainingSec={remainingSec}
                  totalSec={question.timeLimitSec}
                  variant="host"
                />
              )}
          </div>
        </div>

        {/* Stage Body */}
        <div className="my-8 flex-1 flex flex-col justify-center">
          {/* H1: Waiting Screen — Cinematic 16:9 Stage Poster Showcase */}
          {state.phase === 'WAITING' && (
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(280px,420px)_1fr] lg:gap-12">
              {/* Left: Official Event Poster */}
              <div className="mx-auto w-full max-w-[380px] lg:max-w-none">
                <div className="overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-floating)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/bis-talents-17-poster.jpg"
                    alt="BIS TALENTS ครั้งที่ 17 (2026) — Bachok Islamic School"
                    className="mx-auto max-h-[64dvh] w-full rounded-[14px] object-contain"
                  />
                </div>
              </div>

              {/* Right: Event Info, Join Code & Live Connected Teams */}
              <div className="space-y-6 text-center lg:text-left">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                    <StatusBadge tone="primary" icon="live" className="px-4 py-1.5 text-sm">
                      BIS TALENTS ครั้งที่ 17 • 23–24 ธ.ค. 2026
                    </StatusBadge>
                    <StatusBadge tone="neutral" className="px-3 py-1.5 text-xs">
                      Bachok Islamic School (BIS)
                    </StatusBadge>
                  </div>
                  <h1
                    className="font-extrabold tracking-tight leading-tight"
                    style={{ fontSize: 'clamp(1.85rem, 1.35rem + 1.8vw, 3.25rem)' }}
                  >
                    {state.competition.title}
                  </h1>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)]">
                    “ONE STAGE, ENDLESS TALENTS — หนึ่งเวที หลากหลายศักยภาพ”
                  </p>
                </div>

                {/* Join Code Card */}
                <div className="inline-flex flex-col sm:flex-row items-center gap-4 rounded-[16px] border border-[var(--accent-primary-border)] bg-[var(--bg-surface)] px-6 py-4 shadow-[var(--shadow-card)]">
                  <div className="text-center sm:text-left">
                    <div className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
                      ROOM JOIN CODE
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Scan Team QR or open /play
                    </div>
                  </div>
                  <div className="qa-tabular rounded-[12px] border-2 border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] px-7 py-2.5 text-3xl font-extrabold tracking-[0.22em] text-[var(--accent-primary-text)]">
                    {state.competition.code}
                  </div>
                </div>

                {/* Live Connected Teams Grid */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[var(--text-secondary)] lg:justify-start">
                    <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                    <span>
                      Connected Teams: <strong className="text-[var(--text-primary)]">{onlineCount}</strong> / {state.connectedTeams.length}
                    </span>
                  </div>
                  {state.connectedTeams.length === 0 ? (
                    <div className="rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50 p-5 text-sm text-[var(--text-muted)]">
                      Waiting for teams to register and join the arena...
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {state.connectedTeams.map((tm) => (
                        <div
                          key={tm.id}
                          className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--accent-primary-text)]">
                              {tm.teamCode}
                            </span>
                            <StatusBadge
                              tone={tm.isOnline ? 'success' : 'neutral'}
                              icon={tm.isOnline ? 'online' : 'offline'}
                            >
                              {tm.isOnline ? 'Ready' : 'Offline'}
                            </StatusBadge>
                          </div>
                          <div className="mt-1.5 truncate font-semibold text-sm">
                            {tm.teamName}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* H2: Round Intro */}
          {state.phase === 'ROUND_INTRO' && state.currentRound && (
            <div className="mx-auto max-w-3xl rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-5">
              <StatusBadge
                tone={state.currentRound.format === 'BUZZER_BATTLE' ? 'purple' : 'primary'}
                className="px-4 py-1.5 text-sm"
              >
                {state.currentRound.format}
              </StatusBadge>
              <h1
                className="font-extrabold"
                style={{ fontSize: 'clamp(2rem, 1.5rem + 2vw, 3.5rem)' }}
              >
                {state.currentRound.title}
              </h1>
              <div className="flex flex-wrap justify-center gap-4 text-base text-[var(--text-secondary)]">
                <span>{state.currentRound.totalQuestions} Questions</span>
                <span>•</span>
                <span>Timer: {state.currentRound.defaultTimeLimitSec}s</span>
                <span>•</span>
                <span>Correct: +{state.currentRound.defaultCorrectPoints} PTS</span>
              </div>
            </div>
          )}

          {/* H3, H4, H6: Question Display, Simultaneous Quiz, Answer Reveal */}
          {question &&
            (state.phase === 'QUESTION_DISPLAYED' ||
              state.phase === 'TIMER_RUNNING' ||
              state.phase === 'TIMER_FINISHED' ||
              state.phase === 'ANSWER_REVEALED') && (
              <div className="space-y-8">
                {state.phase === 'QUESTION_DISPLAYED' && (
                  <div className="flex justify-center">
                    <StatusBadge tone="warning" className="px-4 py-1.5 text-sm">
                      <Clock className="h-4 w-4 mr-1" />
                      GET READY — WAITING FOR TIMER
                    </StatusBadge>
                  </div>
                )}

                <div
                  className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 leading-relaxed"
                  style={{ fontSize: 'clamp(1.5rem, 1rem + 1.5vw, 2.5rem)' }}
                >
                  <MathContentRenderer content={question.prompt} />
                </div>

                {question.options.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {question.options.map((opt) => {
                      const isCorrect =
                        isRevealed && question.correctOptionKey === opt.key;
                      const isDimmed =
                        isRevealed && question.correctOptionKey !== opt.key;
                      const statCount =
                        isRevealed && state.submissionProgress.optionStats
                          ? state.submissionProgress.optionStats[opt.key] ?? 0
                          : null;

                      return (
                        <div
                          key={opt.key}
                          className={[
                            'flex items-center justify-between gap-4 rounded-[14px] border p-5 transition-opacity duration-200',
                            isCorrect
                              ? 'border-[var(--status-success)] bg-[var(--status-success-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]',
                            isDimmed ? 'opacity-45' : 'opacity-100',
                          ].join(' ')}
                        >
                          <div className="flex items-center gap-4 min-w-0">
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
                              className="font-medium truncate"
                              style={{ fontSize: 'clamp(1.25rem, 1rem + 1vw, 2rem)' }}
                            >
                              <MathContentRenderer content={opt.text} />
                            </span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            {statCount !== null && (
                              <span className="qa-tabular rounded-full bg-[var(--bg-surface)] px-3 py-1 text-sm font-bold text-[var(--text-secondary)]">
                                {statCount}
                              </span>
                            )}
                            {isCorrect && (
                              <CheckCircle2 className="h-8 w-8 text-[var(--status-success)]" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

          {/* H5: Audience-First Buzzer Battle Screen (VERBAL Only — No Eliminated Team List) */}
          {question &&
            state.currentRound?.format === 'BUZZER_BATTLE' &&
            (state.phase === 'BUZZER_OPEN' ||
              state.phase === 'BUZZER_WINNER' ||
              state.phase === 'BUZZER_CLOSED') && (
              <div className="space-y-8">
                <div
                  className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center leading-relaxed"
                  style={{ fontSize: 'clamp(1.5rem, 1rem + 1.5vw, 2.5rem)' }}
                >
                  <MathContentRenderer content={question.prompt} />
                </div>

                {state.phase === 'BUZZER_OPEN' && (
                  <div className="flex items-center justify-center gap-4 rounded-[16px] border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] p-8">
                    <Radio className="h-10 w-10 text-[var(--accent-primary)]" />
                    <span
                      className="font-bold tracking-wide"
                      style={{ fontSize: 'clamp(1.75rem, 1.2rem + 1.5vw, 3rem)' }}
                    >
                      {t.host.buzzerOpen}
                      {state.buzzerState && state.buzzerState.cycleNumber > 1
                        ? ` (#${state.buzzerState.cycleNumber})`
                        : ''}
                    </span>
                  </div>
                )}

                {state.phase === 'BUZZER_WINNER' && state.buzzerState && (
                  <div className="rounded-[16px] border-2 border-[var(--accent-primary)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
                    <StatusBadge tone="warning" className="px-4 py-1.5 text-sm">
                      {t.host.waitingForAnswer}
                    </StatusBadge>
                    <div
                      className="font-bold"
                      style={{ fontSize: 'clamp(2.25rem, 1.5rem + 2vw, 4rem)' }}
                    >
                      {state.buzzerState.winnerTeamName}
                    </div>
                    {state.buzzerState.winnerInstitution && (
                      <div className="text-lg text-[var(--text-secondary)]">
                        {state.buzzerState.winnerInstitution}
                      </div>
                    )}
                  </div>
                )}

                {state.phase === 'BUZZER_CLOSED' && state.buzzerState && (
                  <div className="rounded-[16px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-8 text-center space-y-2">
                    {state.buzzerState.judgmentResult === 'INCORRECT' ? (
                      <>
                        <div className="inline-flex items-center gap-2 text-2xl font-bold text-[var(--status-danger-text)]">
                          <XCircle className="h-8 w-8" />
                          <span>
                            {t.host.incorrectResult}
                            {state.buzzerState.pointsAwarded
                              ? ` (${state.buzzerState.pointsAwarded} PTS)`
                              : ''}
                          </span>
                        </div>
                        <div className="text-xl font-bold">
                          {state.buzzerState.winnerTeamName}
                        </div>
                        {state.buzzerState.winnerNewTotalScore !== null && (
                          <div className="qa-tabular text-base text-[var(--text-secondary)]">
                            Total Score: {state.buzzerState.winnerNewTotalScore}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-2xl font-bold text-[var(--text-secondary)]">
                        {t.host.buzzerClosed}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

          {/* H7 & H8: Leaderboard / Competition Finished */}
          {(state.phase === 'LEADERBOARD' || state.phase === 'FINISHED') && (
            <div className="space-y-6">
              {state.phase === 'FINISHED' && (
                <div className="text-center space-y-2">
                  <Trophy className="mx-auto h-12 w-12 text-[var(--status-warning)]" />
                  <h2 className="text-3xl font-extrabold">OFFICIAL FINAL RESULTS</h2>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {state.leaderboard.overallRankings.slice(0, 3).map((team) => (
                  <div
                    key={team.teamId}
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
                    <div className="mt-2 truncate text-xl font-bold">
                      {team.teamName}
                    </div>
                    <div className="mt-3 qa-tabular text-4xl font-bold">
                      {team.totalScore}
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <table className="w-full text-left">
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th className="px-5 py-3.5">#</th>
                      <th className="px-3 py-3.5">Δ</th>
                      <th className="px-5 py-3.5">Team</th>
                      {state.roundsSummary.map((r) => (
                        <th key={r.id} className="px-4 py-3.5 text-right">
                          R{r.orderIndex + 1}
                        </th>
                      ))}
                      <th className="px-5 py-3.5 text-right">{t.host.overall}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-lg">
                    {state.leaderboard.overallRankings.map((row) => (
                      <tr key={row.teamId} className="h-14">
                        <td className="qa-tabular px-5 font-bold">{row.rank}</td>
                        <td className="px-3 text-sm font-semibold">
                          {row.delta > 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[var(--status-success-text)]">
                              <ArrowUp className="h-4 w-4" />+{row.delta}
                            </span>
                          ) : row.delta < 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[var(--status-danger-text)]">
                              <ArrowDown className="h-4 w-4" />
                              {row.delta}
                            </span>
                          ) : (
                            <Minus className="h-4 w-4 text-[var(--text-secondary)]" />
                          )}
                        </td>
                        <td className="px-5 font-semibold">
                          {row.teamName}{' '}
                          <span className="ml-2 text-sm font-normal text-[var(--text-secondary)]">
                            {row.institution}
                          </span>
                        </td>
                        {state.roundsSummary.map((r) => (
                          <td
                            key={r.id}
                            className="qa-tabular px-4 text-right text-[var(--text-secondary)]"
                          >
                            {row.roundScores[r.id] ?? 0}
                          </td>
                        ))}
                        <td className="qa-tabular px-5 text-right text-2xl font-bold">
                          {row.totalScore}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Status Bar */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--text-secondary)]">
          <span>QUIZ ARENA • Audience Stage Display</span>
          {(state.phase === 'TIMER_RUNNING' || state.phase === 'TIMER_FINISHED') && (
            <span className="qa-tabular font-semibold text-[var(--text-primary)]">
              {t.host.submittedCount}: {state.submissionProgress.submittedCount} /{' '}
              {state.submissionProgress.totalActiveTeams} {t.host.teamsUnit}
            </span>
          )}
          {isRevealed && question?.explanation && (
            <span className="text-[var(--status-success-text)]">
              <MathContentRenderer content={question.explanation} />
            </span>
          )}
        </div>
      </main>
    </div>
  );
}
