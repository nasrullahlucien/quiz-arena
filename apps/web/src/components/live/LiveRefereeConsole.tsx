'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  Eye,
  Trophy,
  Monitor,
  ListOrdered,
  Users,
  SkipForward,
  CheckCircle2,
  Flag,
  Bell,
  Check,
  X,
  RotateCcw,
  SlidersHorizontal,
  Lock,
  Unlock,
  ShieldAlert,
  Wifi,
  KeyRound,
} from 'lucide-react';
import { SERVER_EVENTS, type LivePhase } from '@quiz-arena/shared';
import {
  Button,
  DrawerDialog,
  MathContentRenderer,
  ServerCountdownTimer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { apiFetch, ApiError } from '@/lib/api';
import { createArenaSocket, useSyncedRemainingSec } from '@/lib/socket';
import { useI18n } from '@/lib/i18n';

interface RefereeLiveState {
  serverTimeMs: number;
  competition: { id: string; title: string; code: string; status: string };
  phase: LivePhase;
  isPaused: boolean;
  pauseReason: string | null;
  timerEndsAt: string | null;
  timerRemainingMs: number | null;
  currentRound: {
    id: string;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
  } | null;
  currentQuestion: {
    id: string;
    questionNumber: number;
    totalQuestionsInRound: number;
    prompt: string;
    options: Array<{ key: string; text: string }>;
    points: number;
    timeLimitSec: number;
    correctOptionKey: string | null;
    referenceAnswer: string | null;
    explanation: string | null;
  } | null;
  buzzerState: {
    cycleId: string | null;
    cycleNumber: number;
    status: string;
    winnerTeamId: string | null;
    winnerTeamName: string | null;
    reactionTimeMs: number | null;
    judgmentResult: 'CORRECT' | 'INCORRECT' | null;
    eliminatedTeams: Array<{ id: string; teamCode: string; teamName: string }>;
    cycleHistory: Array<{
      id: string;
      cycleNumber: number;
      status: string;
      winnerTeamName: string | null;
      judgmentResult: string | null;
      judgmentReason: string | null;
      pointsAwarded: number | null;
      judgedByName: string | null;
      judgedAt: string | null;
    }>;
  } | null;
  submissionProgress: {
    submittedCount: number;
    totalActiveTeams: number;
  };
  rounds: Array<{
    id: string;
    orderIndex: number;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
    mobileOptionDisplayMode: string;
    questions: Array<{
      id: string;
      questionNumber: number;
      snapshotPrompt: string;
      status: string;
      points: number;
      timeLimitSec: number;
    }>;
  }>;
  teams: Array<{
    id: string;
    teamCode: string;
    teamName: string;
    institution: string;
    isOnline: boolean;
    isLocked: boolean;
    lockedReason: string | null;
    violationCount: number;
    totalScore: number;
    rank: number | null;
    currentAnswer: {
      status: 'SUBMITTED' | 'UNANSWERED';
      selectedOptionKey: string | null;
      isCorrect: boolean | null;
    } | null;
  }>;
  hostOnlineCount?: number;
  hostDisconnectPolicy?: 'AUTO_PAUSE' | 'NOTIFY_ONLY';
  antiCheatStrikeLimit?: number;
  eventsSummary?: {
    antiCheatEvents: Array<{
      id: string;
      teamCode: string;
      teamName: string;
      eventType: string;
      strikeNumber: number;
      actionTaken: string;
      createdAt: string;
    }>;
    connectivityEvents: Array<{
      id: string;
      role: string;
      teamCode: string | null;
      teamName: string | null;
      eventType: string;
      createdAt: string;
    }>;
    sessionEvents: Array<{
      id: string;
      teamCode: string;
      teamName: string;
      eventType: string;
      createdAt: string;
    }>;
  };
}

export function LiveRefereeConsole({ competitionId }: { competitionId: string }) {
  const { t } = useI18n();
  const [state, setState] = useState<RefereeLiveState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);
  const [teamsDrawerOpen, setTeamsDrawerOpen] = useState(false);
  const [scoreDrawerOpen, setScoreDrawerOpen] = useState(false);
  const [adjTeamId, setAdjTeamId] = useState('');
  const [adjDelta, setAdjDelta] = useState('10');
  const [adjReason, setAdjReason] = useState('');
  const [judgeReason, setJudgeReason] = useState('');
  const [rightTab, setRightTab] = useState<'teams' | 'alerts'>('teams');
  const [alertCategory, setAlertCategory] = useState<'anti_cheat' | 'connectivity' | 'session'>('anti_cheat');
  const [lockModalTeam, setLockModalTeam] = useState<{
    id: string;
    teamCode: string;
    teamName: string;
    isLocked: boolean;
  } | null>(null);
  const [lockReason, setLockReason] = useState('');

  useEffect(() => {
    apiFetch<RefereeLiveState>(`/api/live/${competitionId}/referee-state`)
      .then((initial) => {
        setClockOffsetMs(initial.serverTimeMs - Date.now());
        setState(initial);
      })
      .catch((err) => setError(err.message));

    const socket = createArenaSocket({ role: 'referee', competitionId });
    socket.on(SERVER_EVENTS.STATE_SYNC, (next: RefereeLiveState) => {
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

  const runAction = async (endpoint: string, body?: unknown) => {
    setBusy(true);
    setError(null);
    try {
      const next = await apiFetch<RefereeLiveState>(
        `/api/live/${competitionId}/${endpoint}`,
        {
          method: 'POST',
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      setClockOffsetMs(next.serverTimeMs - Date.now());
      setState(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleJudgeBuzzer = async (result: 'CORRECT' | 'INCORRECT') => {
    if (!state?.buzzerState?.cycleId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ state: RefereeLiveState }>(
        `/api/live/${competitionId}/buzzer/judge`,
        {
          method: 'POST',
          body: JSON.stringify({
            cycleId: state.buzzerState.cycleId,
            judgmentResult: result,
            reason: judgeReason.trim() || undefined,
            idempotencyKey: crypto.randomUUID(),
          }),
        },
      );
      setJudgeReason('');
      setState(res.state);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Judgment failed');
    } finally {
      setBusy(false);
    }
  };

  const handleScoreAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = adjTeamId || state?.teams[0]?.id;
    if (!targetId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ state: RefereeLiveState }>(
        `/api/live/${competitionId}/score-adjust`,
        {
          method: 'POST',
          body: JSON.stringify({
            teamId: targetId,
            deltaPoints: Number(adjDelta),
            reason: adjReason.trim(),
          }),
        },
      );
      setState(res.state);
      setAdjReason('');
      setScoreDrawerOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Score adjustment failed');
    } finally {
      setBusy(false);
    }
  };

  const findNextQuestion = () => {
    if (!state) return null;
    for (const r of state.rounds) {
      for (const q of r.questions) {
        if (q.status === 'PENDING') {
          return { roundId: r.id, questionId: q.id, label: `R${r.orderIndex + 1} Q${q.questionNumber}` };
        }
      }
    }
    return null;
  };

  const nextQ = findNextQuestion();

  const renderQueue = () => (
    <div className="space-y-4">
      {state?.rounds.map((r) => (
        <div key={r.id} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[var(--text-secondary)]">
            <span className="truncate">{r.title}</span>
            <StatusBadge tone={r.format === 'BUZZER_BATTLE' ? 'purple' : 'primary'}>
              {r.format === 'BUZZER_BATTLE' ? 'BUZZ' : 'QUIZ'}
            </StatusBadge>
          </div>
          {r.questions.map((q) => {
            const isCurrent = state.currentQuestion?.id === q.id;
            return (
              <button
                key={q.id}
                type="button"
                disabled={busy}
                onClick={() => {
                  void runAction('display-question', {
                    roundId: r.id,
                    questionId: q.id,
                  });
                  setQueueDrawerOpen(false);
                }}
                className={[
                  'flex w-full items-center justify-between gap-2 rounded-[8px] border px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                  isCurrent
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--text-primary)] font-semibold'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                ].join(' ')}
              >
                <span className="truncate">
                  Q{q.questionNumber} (+{q.points})
                </span>
                <StatusBadge
                  tone={
                    isCurrent
                      ? 'primary'
                      : q.status === 'REVEALED'
                        ? 'success'
                        : 'neutral'
                  }
                >
                  {q.status}
                </StatusBadge>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  const renderTeams = () => (
    <div className="space-y-2">
      {state?.teams.map((tm) => (
        <div
          key={tm.id}
          className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
        >
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">
              {tm.teamCode} • {tm.teamName}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <StatusBadge
                tone={tm.isOnline ? 'success' : 'warning'}
                icon={tm.isOnline ? 'online' : 'offline'}
              >
                {tm.isOnline ? 'Online' : 'Offline'}
              </StatusBadge>
              {tm.isLocked && (
                <StatusBadge tone="danger" icon="locked">
                  Locked
                </StatusBadge>
              )}
              {!tm.isLocked && tm.violationCount > 0 && (
                <StatusBadge tone="warning" icon="warning">
                  Strike {tm.violationCount}/{state?.antiCheatStrikeLimit ?? 2}
                </StatusBadge>
              )}
              {tm.currentAnswer?.status === 'SUBMITTED' && (
                <StatusBadge tone="primary" icon="success">
                  Ans: {tm.currentAnswer.selectedOptionKey}
                </StatusBadge>
              )}
              {tm.currentAnswer?.status === 'UNANSWERED' && (
                <StatusBadge tone="neutral">Unanswered</StatusBadge>
              )}
            </div>
            {tm.isLocked && tm.lockedReason && (
              <div className="mt-1 text-[11px] text-[var(--status-danger-text)]">
                {tm.lockedReason}
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <span className="qa-tabular text-base font-bold">{tm.totalScore}</span>
            <button
              type="button"
              onClick={() => {
                setLockModalTeam({
                  id: tm.id,
                  teamCode: tm.teamCode,
                  teamName: tm.teamName,
                  isLocked: tm.isLocked,
                });
                setLockReason('');
              }}
              className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                tm.isLocked
                  ? 'border-[var(--status-success-border)] bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tm.isLocked ? (
                <>
                  <Unlock className="h-3 w-3" /> Unlock
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Lock
                </>
              )}
            </button>
          </div>
        </div>
      ))}
    </div>
  );

  const handleLockOrUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lockModalTeam || lockReason.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const action = lockModalTeam.isLocked ? 'unlock' : 'lock';
      const next = await apiFetch<RefereeLiveState>(
        `/api/live/${competitionId}/teams/${lockModalTeam.id}/${action}`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: lockReason.trim() }),
        },
      );
      setState(next);
      setLockModalTeam(null);
      setLockReason('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update team lock');
    } finally {
      setBusy(false);
    }
  };

  const renderRightPanel = () => {
    const antiCheatCount = state?.eventsSummary?.antiCheatEvents.length ?? 0;
    const lockedCount = state?.teams.filter((tm) => tm.isLocked).length ?? 0;
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-[8px] bg-[var(--bg-canvas)] p-1">
          <button
            type="button"
            onClick={() => setRightTab('teams')}
            className={`rounded-[6px] py-1.5 text-xs font-semibold transition-colors ${
              rightTab === 'teams'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Teams ({state?.teams.length ?? 0})
            {lockedCount > 0 ? ` • ${lockedCount} Locked` : ''}
          </button>
          <button
            type="button"
            onClick={() => setRightTab('alerts')}
            className={`rounded-[6px] py-1.5 text-xs font-semibold transition-colors ${
              rightTab === 'alerts'
                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Events ({antiCheatCount})
          </button>
        </div>

        {rightTab === 'teams' ? (
          renderTeams()
        ) : (
          <div className="space-y-3">
            {/* Transparent Browser Detection Limitation Notice */}
            <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Policy Note:</strong> Normal disconnects are logged under <em>Connectivity</em> and <strong>never</strong> count as Anti-Cheat strikes. Browser APIs cannot detect external devices or identify other open apps.
            </div>

            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setAlertCategory('anti_cheat')}
                className={`flex items-center justify-center gap-1 rounded-[6px] border py-1.5 text-[11px] font-semibold ${
                  alertCategory === 'anti_cheat'
                    ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-[var(--status-danger-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                <ShieldAlert className="h-3 w-3" />
                Anti-Cheat ({state?.eventsSummary?.antiCheatEvents.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setAlertCategory('connectivity')}
                className={`flex items-center justify-center gap-1 rounded-[6px] border py-1.5 text-[11px] font-semibold ${
                  alertCategory === 'connectivity'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                <Wifi className="h-3 w-3" />
                Net ({state?.eventsSummary?.connectivityEvents.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setAlertCategory('session')}
                className={`flex items-center justify-center gap-1 rounded-[6px] border py-1.5 text-[11px] font-semibold ${
                  alertCategory === 'session'
                    ? 'border-[var(--accent-purple)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                <KeyRound className="h-3 w-3" />
                Session ({state?.eventsSummary?.sessionEvents.length ?? 0})
              </button>
            </div>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto text-xs">
              {alertCategory === 'anti_cheat' &&
                ((state?.eventsSummary?.antiCheatEvents.length ?? 0) === 0 ? (
                  <div className="py-6 text-center text-[var(--text-muted)]">
                    No focus violations recorded.
                  </div>
                ) : (
                  state?.eventsSummary?.antiCheatEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold">
                          {ev.teamCode} • {ev.teamName}
                        </span>
                        <StatusBadge
                          tone={
                            ev.actionTaken === 'LOCKED'
                              ? 'danger'
                              : ev.actionTaken === 'WARNING'
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {ev.actionTaken}
                        </StatusBadge>
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>
                          {ev.eventType} (Strike #{ev.strikeNumber})
                        </span>
                        <span>{new Date(ev.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))
                ))}

              {alertCategory === 'connectivity' &&
                ((state?.eventsSummary?.connectivityEvents.length ?? 0) === 0 ? (
                  <div className="py-6 text-center text-[var(--text-muted)]">
                    No connectivity events recorded.
                  </div>
                ) : (
                  state?.eventsSummary?.connectivityEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold">
                          {ev.role === 'HOST'
                            ? 'Host Projector'
                            : `${ev.teamCode ?? ''} • ${ev.teamName ?? 'Player'}`}
                        </span>
                        <StatusBadge
                          tone={
                            ev.eventType.includes('DISCONNECTED')
                              ? 'warning'
                              : 'success'
                          }
                        >
                          {ev.eventType}
                        </StatusBadge>
                      </div>
                      <div className="mt-1 text-right text-[11px] text-[var(--text-secondary)]">
                        {new Date(ev.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  ))
                ))}

              {alertCategory === 'session' &&
                ((state?.eventsSummary?.sessionEvents.length ?? 0) === 0 ? (
                  <div className="py-6 text-center text-[var(--text-muted)]">
                    No session events recorded.
                  </div>
                ) : (
                  state?.eventsSummary?.sessionEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold">
                          {ev.teamCode} • {ev.teamName}
                        </span>
                        <StatusBadge
                          tone={
                            ev.eventType === 'DUPLICATE_SESSION_ATTEMPT'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {ev.eventType}
                        </StatusBadge>
                      </div>
                      <div className="mt-1 text-right text-[11px] text-[var(--text-secondary)]">
                        {new Date(ev.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  ))
                ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderPrimaryActions = () => {
    if (!state) return null;

    if (state.phase === 'WAITING') {
      return (
        <Button
          variant="primary"
          size="xl"
          fullWidth
          isLoading={busy}
          leftIcon={<Play className="h-5 w-5" />}
          onClick={() => runAction('start')}
        >
          START COMPETITION
        </Button>
      );
    }

    if (state.phase === 'ROUND_INTRO') {
      return (
        <Button
          variant="primary"
          size="xl"
          fullWidth
          isLoading={busy}
          disabled={!nextQ}
          leftIcon={<SkipForward className="h-5 w-5" />}
          onClick={() =>
            nextQ &&
            runAction('display-question', {
              roundId: nextQ.roundId,
              questionId: nextQ.questionId,
            })
          }
        >
          DISPLAY FIRST QUESTION {nextQ ? `(${nextQ.label})` : ''}
        </Button>
      );
    }

    if (state.phase === 'QUESTION_DISPLAYED') {
      if (state.currentRound?.format === 'BUZZER_BATTLE') {
        return (
          <Button
            variant="primary"
            size="xl"
            fullWidth
            isLoading={busy}
            leftIcon={<Bell className="h-5 w-5" />}
            onClick={() => runAction('buzzer/open')}
          >
            {t.referee.openBuzzer}
          </Button>
        );
      }
      return (
        <Button
          variant="primary"
          size="xl"
          fullWidth
          isLoading={busy}
          leftIcon={<Play className="h-5 w-5" />}
          onClick={() => runAction('start-timer')}
        >
          {t.referee.startTimer} ({state.currentQuestion?.timeLimitSec ?? 30}s)
        </Button>
      );
    }

    if (state.phase === 'BUZZER_OPEN') {
      return (
        <Button
          variant="warning"
          size="xl"
          fullWidth
          isLoading={busy}
          leftIcon={<Pause className="h-5 w-5" />}
          onClick={() => runAction('buzzer/close')}
        >
          CLOSE BUZZER
        </Button>
      );
    }

    if (state.phase === 'BUZZER_WINNER') {
      return (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="success"
              size="xl"
              fullWidth
              isLoading={busy}
              leftIcon={<Check className="h-5 w-5" />}
              onClick={() => handleJudgeBuzzer('CORRECT')}
            >
              {t.referee.correct}
            </Button>
            <Button
              variant="danger"
              size="xl"
              fullWidth
              isLoading={busy}
              leftIcon={<X className="h-5 w-5" />}
              onClick={() => handleJudgeBuzzer('INCORRECT')}
            >
              {t.referee.incorrect}
            </Button>
          </div>
          <input
            value={judgeReason}
            onChange={(e) => setJudgeReason(e.target.value)}
            placeholder="Optional judgment note / reason..."
            className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
        </div>
      );
    }

    if (state.phase === 'BUZZER_CLOSED') {
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            isLoading={busy}
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={() => runAction('buzzer/reopen')}
          >
            {t.referee.reopenBuzzer} (#{(state.buzzerState?.cycleNumber ?? 0) + 1})
          </Button>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            isLoading={busy}
            leftIcon={<Eye className="h-4 w-4" />}
            onClick={() => runAction('reveal-answer')}
          >
            REVEAL &amp; END QUESTION
          </Button>
        </div>
      );
    }

    if (state.phase === 'TIMER_RUNNING') {
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            variant="warning"
            size="lg"
            fullWidth
            isLoading={busy}
            leftIcon={<Pause className="h-4 w-4" />}
            onClick={() => runAction('finish-timer')}
          >
            FINISH TIMER EARLY
          </Button>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            disabled
            leftIcon={<Eye className="h-4 w-4" />}
          >
            REVEAL (Wait for Timer)
          </Button>
        </div>
      );
    }

    if (state.phase === 'TIMER_FINISHED') {
      return (
        <Button
          variant="success"
          size="xl"
          fullWidth
          isLoading={busy}
          leftIcon={<CheckCircle2 className="h-5 w-5" />}
          onClick={() => runAction('reveal-answer')}
        >
          {t.referee.revealAnswer} &amp; SCORE
        </Button>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {nextQ ? (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            isLoading={busy}
            leftIcon={<SkipForward className="h-4 w-4" />}
            onClick={() =>
              runAction('display-question', {
                roundId: nextQ.roundId,
                questionId: nextQ.questionId,
              })
            }
          >
            NEXT ({nextQ.label})
          </Button>
        ) : (
          <Button
            variant="success"
            size="lg"
            fullWidth
            isLoading={busy}
            leftIcon={<Flag className="h-4 w-4" />}
            onClick={() => runAction('finish')}
          >
            FINISH COMPETITION
          </Button>
        )}
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          isLoading={busy}
          leftIcon={<Trophy className="h-4 w-4" />}
          onClick={() => runAction('leaderboard')}
        >
          SHOW LEADERBOARD
        </Button>
        <Link href={`/host/${competitionId}`} target="_blank" className="w-full">
          <Button variant="ghost" size="lg" fullWidth leftIcon={<Monitor className="h-4 w-4" />}>
            OPEN HOST
          </Button>
        </Link>
      </div>
    );
  };

  if (error && !state) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--bg-canvas)] p-6 text-center space-y-3">
        <div className="text-sm text-[var(--status-danger-text)]">{error}</div>
        <Link href="/admin/login">
          <Button variant="primary">Sign In as Staff / Referee</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/referee"
            className="rounded-[6px] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]"
          >
            ← Ref
          </Link>
          <h1 className="truncate text-sm font-bold sm:text-base">
            {state?.competition.title ?? 'Referee Live Console'}
          </h1>
          {state && (
            <StatusBadge
              tone={state.isPaused ? 'warning' : 'success'}
              icon={state.isPaused ? 'paused' : 'live'}
            >
              {state.isPaused ? 'PAUSED' : state.phase}
            </StatusBadge>
          )}
          {state && (
            <StatusBadge
              tone={(state.hostOnlineCount ?? 0) > 0 ? 'success' : 'warning'}
              icon={(state.hostOnlineCount ?? 0) > 0 ? 'online' : 'offline'}
              className="hidden sm:inline-flex"
            >
              Host: {(state.hostOnlineCount ?? 0) > 0 ? `${state.hostOnlineCount} Online` : 'Offline'}
            </StatusBadge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="xl:hidden"
            leftIcon={<ListOrdered className="h-4 w-4" />}
            onClick={() => setQueueDrawerOpen(true)}
          >
            Queue
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            leftIcon={<Users className="h-4 w-4" />}
            onClick={() => setTeamsDrawerOpen(true)}
          >
            Teams ({state?.teams.length ?? 0})
          </Button>

          {state && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              onClick={() => {
                if (!adjTeamId && state.teams[0]) setAdjTeamId(state.teams[0].id);
                setScoreDrawerOpen(true);
              }}
            >
              Adjust Score
            </Button>
          )}

          {state && (
            <Button
              variant={state.isPaused ? 'success' : 'warning'}
              size="sm"
              isLoading={busy}
              leftIcon={state.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              onClick={() => runAction(state.isPaused ? 'resume' : 'pause')}
            >
              {state.isPaused ? t.referee.resume : t.referee.pause}
            </Button>
          )}

          <Link href={`/host/${competitionId}`} target="_blank" className="hidden md:inline-flex">
            <Button variant="ghost" size="sm" leftIcon={<Monitor className="h-4 w-4" />}>
              Host
            </Button>
          </Link>
          <ThemeToggle compact />
          <LanguageSwitcher compact />
        </div>
      </header>

      {/* Responsive 3-Col / 2-Col / Single-Col Grid */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-3 pb-44 sm:p-4 lg:grid-cols-[1fr_300px] lg:pb-4 xl:grid-cols-[260px_1fr_320px]">
        <aside className="hidden xl:block">
          <SurfaceCard level="surface" padding="md" className="sticky top-[72px]">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.referee.questionQueue}
            </h2>
            {renderQueue()}
          </SurfaceCard>
        </aside>

        <main className="min-w-0 space-y-4">
          {error && (
            <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]">
              {error}
            </div>
          )}

          <SurfaceCard level="surface" padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge tone="primary">
                {state?.currentRound?.title ?? 'Waiting to Start'}
              </StatusBadge>
              {state && (
                <span className="qa-tabular text-xs font-semibold text-[var(--text-secondary)]">
                  Join Code: {state.competition.code}
                </span>
              )}
            </div>

            {state?.currentQuestion ? (
              <>
                <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-base leading-relaxed">
                  <MathContentRenderer content={state.currentQuestion.prompt} />
                </div>

                {/* Referee-Only Answer Key */}
                <div className="rounded-[10px] border border-[var(--status-success-border)] bg-[var(--status-success-soft)] p-3.5">
                  <div className="text-xs font-semibold text-[var(--status-success-text)]">
                    {t.referee.answerKey}
                  </div>
                  <div className="mt-1 text-sm font-semibold">
                    {state.currentQuestion.correctOptionKey
                      ? `Option ${state.currentQuestion.correctOptionKey}`
                      : state.currentQuestion.referenceAnswer ? (
                          <MathContentRenderer
                            content={state.currentQuestion.referenceAnswer}
                          />
                        ) : (
                          '—'
                        )}
                  </div>
                  {state.currentQuestion.explanation && (
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">
                      <MathContentRenderer content={state.currentQuestion.explanation} />
                    </div>
                  )}
                </div>

                {state.currentRound?.format === 'SIMULTANEOUS_QUIZ' ? (
                  <ServerCountdownTimer
                    remainingSec={remainingSec}
                    totalSec={state.currentQuestion.timeLimitSec}
                    variant="referee"
                    label={`Server Timer • Submitted ${state.submissionProgress.submittedCount} / ${state.submissionProgress.totalActiveTeams} Teams`}
                  />
                ) : (
                  <div className="space-y-3">
                    {state.phase === 'BUZZER_WINNER' && state.buzzerState && (
                      <div className="rounded-[10px] border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] p-3.5">
                        <div className="text-xs font-semibold text-[var(--accent-primary-text)]">
                          BUZZER WINNER (WAITING FOR VERBAL ANSWER)
                        </div>
                        <div className="mt-1 flex items-baseline justify-between gap-2">
                          <span className="text-lg font-bold">
                            {state.buzzerState.winnerTeamName}
                          </span>
                          <span className="qa-tabular text-xs text-[var(--text-secondary)]">
                            Reaction: {state.buzzerState.reactionTimeMs ?? 0} ms • Cycle #
                            {state.buzzerState.cycleNumber}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Eliminated Teams — STRICTLY REFEREE ONLY */}
                    {state.buzzerState && state.buzzerState.eliminatedTeams.length > 0 && (
                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                        <div className="text-xs font-medium text-[var(--text-secondary)]">
                          {t.referee.eliminatedTitle}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {state.buzzerState.eliminatedTeams.map((et) => (
                            <StatusBadge key={et.id} tone="danger" icon="danger">
                              {et.teamCode} • {et.teamName}
                            </StatusBadge>
                          ))}
                        </div>
                      </div>
                    )}

                    {state.buzzerState && state.buzzerState.cycleHistory.length > 0 && (
                      <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-1.5 text-xs">
                        <div className="font-semibold text-[var(--text-secondary)]">
                          Buzzer Cycle History
                        </div>
                        {state.buzzerState.cycleHistory.map((ch) => (
                          <div key={ch.id} className="flex items-center justify-between gap-2">
                            <span>
                              Cycle #{ch.cycleNumber}: <strong>{ch.winnerTeamName ?? '—'}</strong>
                            </span>
                            <StatusBadge
                              tone={
                                ch.judgmentResult === 'CORRECT'
                                  ? 'success'
                                  : ch.judgmentResult === 'INCORRECT'
                                    ? 'danger'
                                    : 'neutral'
                              }
                            >
                              {ch.judgmentResult ?? ch.status}
                              {ch.pointsAwarded !== null ? ` (${ch.pointsAwarded >= 0 ? '+' : ''}${ch.pointsAwarded})` : ''}
                            </StatusBadge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-secondary)]">
                Select a question from the queue or press the primary action below to advance the competition.
              </div>
            )}
          </SurfaceCard>

          {/* Desktop & Tablet Landscape Pinned Action Deck */}
          <SurfaceCard
            level="elevated"
            padding="md"
            className="hidden lg:block sticky bottom-4 shadow-[var(--shadow-floating)]"
          >
            {renderPrimaryActions()}
          </SurfaceCard>
        </main>

        <aside className="hidden lg:block">
          <SurfaceCard level="surface" padding="md" className="sticky top-[72px]">
            {renderRightPanel()}
          </SurfaceCard>
        </aside>
      </div>

      {/* Mobile & Tablet Portrait Sticky Action Dock */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-floating)] lg:hidden">
        <div className="mx-auto max-w-2xl">{renderPrimaryActions()}</div>
      </div>

      <DrawerDialog
        open={queueDrawerOpen}
        onClose={() => setQueueDrawerOpen(false)}
        title={t.referee.questionQueue}
        side="left"
      >
        {renderQueue()}
      </DrawerDialog>

      <DrawerDialog
        open={teamsDrawerOpen}
        onClose={() => setTeamsDrawerOpen(false)}
        title="Teams & Events"
        side="right"
      >
        {renderRightPanel()}
      </DrawerDialog>

      <DrawerDialog
        open={Boolean(lockModalTeam)}
        onClose={() => setLockModalTeam(null)}
        title={
          lockModalTeam?.isLocked
            ? `Unlock Team: ${lockModalTeam.teamCode}`
            : `Lock Team: ${lockModalTeam?.teamCode ?? ''}`
        }
        side="right"
      >
        {lockModalTeam && (
          <form onSubmit={handleLockOrUnlockSubmit} className="space-y-4">
            <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs">
              <div className="font-bold text-sm">
                {lockModalTeam.teamCode} • {lockModalTeam.teamName}
              </div>
              <p className="mt-1 text-[var(--text-secondary)]">
                {lockModalTeam.isLocked
                  ? 'Unlocking restores this team’s ability to submit answers/buzz and resets its active strike counter. Full history remains in the Audit Log.'
                  : 'Locking temporarily prevents this team from submitting answers or pressing the buzzer. It does not deduct score or disqualify the team.'}
              </p>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Mandatory Reason (Recorded in Audit Log) *
              </label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={lockReason}
                onChange={(e) => setLockReason(e.target.value)}
                placeholder={
                  lockModalTeam.isLocked
                    ? 'e.g. Verified accidental screen lock on stage tablet'
                    : 'e.g. Referee pause lock pending verification'
                }
                className="qa-control w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm"
              />
            </div>
            <Button
              type="submit"
              variant={lockModalTeam.isLocked ? 'success' : 'danger'}
              fullWidth
              isLoading={busy}
              disabled={lockReason.trim().length < 3}
            >
              {lockModalTeam.isLocked ? 'Confirm Unlock Team' : 'Confirm Lock Team'}
            </Button>
          </form>
        )}
      </DrawerDialog>

      <DrawerDialog
        open={scoreDrawerOpen}
        onClose={() => setScoreDrawerOpen(false)}
        title="Manual Score Adjustment (Audit Logged)"
        side="right"
      >
        <form onSubmit={handleScoreAdjust} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Team</label>
            <select
              value={adjTeamId}
              onChange={(e) => setAdjTeamId(e.target.value)}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              {state?.teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  [{tm.teamCode}] {tm.teamName} (Current: {tm.totalScore})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Delta Points (e.g. +10 or -5)
            </label>
            <input
              type="number"
              required
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              className="qa-tabular qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Mandatory Reason (Recorded in Score Ledger &amp; Audit Log) *
            </label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Explain why score is being adjusted..."
              className="qa-control w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 text-sm"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={busy}
            disabled={adjReason.trim().length < 3 || Number(adjDelta) === 0}
          >
            Apply Score Adjustment
          </Button>
        </form>
      </DrawerDialog>
    </div>
  );
}
