'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  Lock,
  WifiOff,
  Clock,
  PauseCircle,
  Trophy,
  Bell,
  AlertTriangle,
} from 'lucide-react';
import {
  CLIENT_COMMANDS,
  SERVER_EVENTS,
  type LivePhase,
  type MobileOptionDisplayMode,
} from '@quiz-arena/shared';
import {
  Button,
  MathContentRenderer,
  ServerCountdownTimer,
  StatusBadge,
} from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { createArenaSocket, useSyncedRemainingSec } from '@/lib/socket';
import { useI18n } from '@/lib/i18n';
import type { Socket } from 'socket.io-client';

interface PlayerLiveState {
  serverTimeMs: number;
  competition: { id: string; title: string; code: string; status: string };
  team: {
    id: string;
    teamCode: string;
    teamName: string;
    institution: string;
    isLocked: boolean;
    lockedReason: string | null;
    violationCount?: number;
    antiCheatStrikeLimit?: number;
    totalScore: number;
    rank: number | null;
  } | null;
  phase: LivePhase;
  isPaused: boolean;
  pauseReason: string | null;
  timerEndsAt: string | null;
  timerRemainingMs: number | null;
  currentRound: {
    id: string;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
    mobileOptionDisplayMode: MobileOptionDisplayMode;
  } | null;
  currentQuestion: {
    id: string;
    questionNumber: number;
    totalQuestionsInRound: number;
    timeLimitSec: number;
    mobileOptionDisplayMode: MobileOptionDisplayMode;
    options: Array<{ key: string; text?: string }>;
    correctOptionKey: string | null;
  } | null;
  buzzerState: {
    cycleId: string | null;
    cycleNumber: number;
    playerStatus:
      | 'BUZZER_OPEN'
      | 'BUZZER_CLOSED'
      | 'YOU_WON'
      | 'NOT_SELECTED'
      | 'ELIMINATED';
    isEligible: boolean;
    winnerTeamName: string | null;
  } | null;
  myAnswer: {
    selectedOptionKey: string | null;
    status: 'SUBMITTED' | 'UNANSWERED';
    isCorrect: boolean | null;
    pointsAwarded: number | null;
  } | null;
}

export function LivePlayerRemote({ competitionId }: { competitionId: string }) {
  const { t, locale } = useI18n();
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [missingSession, setMissingSession] = useState(false);
  const [state, setState] = useState<PlayerLiveState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [buzzing, setBuzzing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [warningNotice, setWarningNotice] = useState<{
    eventType: string;
    strikeNumber: number;
    strikeLimit: number;
  } | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem(`qa_team_session:${competitionId}`);
    if (!token) {
      setMissingSession(true);
      return;
    }

    const socket = createArenaSocket({
      role: 'player',
      competitionId,
      teamSessionToken: token,
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on(SERVER_EVENTS.STATE_SYNC, (next: PlayerLiveState) => {
      if (typeof next.serverTimeMs === 'number') {
        setClockOffsetMs(next.serverTimeMs - Date.now());
      }
      setState((prev) => {
        if (prev?.currentQuestion?.id !== next.currentQuestion?.id) {
          setSelectedKey(null);
          setSubmitError(null);
        }
        return next;
      });
    });

    socket.on(
      SERVER_EVENTS.ANTI_CHEAT_WARNING,
      (payload: { eventType: string; strikeNumber: number; strikeLimit: number }) => {
        setWarningNotice(payload);
      },
    );

    socket.on(SERVER_EVENTS.TEAM_UNLOCKED, () => {
      setWarningNotice(null);
    });

    socket.on('error', (err: { code?: string }) => {
      if (err?.code === 'INVALID_TEAM_SESSION') {
        setMissingSession(true);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [competitionId]);

  // Anti-cheat focus monitoring (transparent browser visibility / pagehide detection)
  useEffect(() => {
    const reportFocus = (eventType: 'TAB_HIDDEN' | 'PAGE_HIDE') => {
      if (!socketRef.current?.connected) return;
      socketRef.current.emit(CLIENT_COMMANDS.PLAYER_REPORT_FOCUS_EVENT, {
        eventType,
        metadata: {
          visibilityState: document.visibilityState,
          reportedAt: new Date().toISOString(),
        },
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        reportFocus('TAB_HIDDEN');
      }
    };
    const onPageHide = () => {
      reportFocus('PAGE_HIDE');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  const remainingSec = useSyncedRemainingSec({
    phase: state?.phase ?? 'WAITING',
    isPaused: state?.isPaused ?? false,
    timerEndsAt: state?.timerEndsAt,
    timerRemainingMs: state?.timerRemainingMs,
    defaultDurationSec: state?.currentQuestion?.timeLimitSec ?? 30,
    clockOffsetMs,
  });

  const handleBuzz = () => {
    if (
      !socketRef.current ||
      !state?.currentQuestion ||
      !state.buzzerState?.cycleId ||
      buzzing
    ) {
      return;
    }
    setBuzzing(true);
    socketRef.current.emit(
      CLIENT_COMMANDS.PLAYER_BUZZ,
      {
        questionId: state.currentQuestion.id,
        cycleId: state.buzzerState.cycleId,
      },
      () => {
        setBuzzing(false);
      },
    );
  };

  const handleConfirmAnswer = () => {
    if (!socketRef.current || !state?.currentQuestion || !selectedKey || submitting) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const clientRequestId = crypto.randomUUID();
    socketRef.current.emit(
      CLIENT_COMMANDS.PLAYER_SUBMIT_ANSWER,
      {
        questionId: state.currentQuestion.id,
        optionKey: selectedKey,
        clientRequestId,
      },
      (ack: { ok: boolean; error?: string }) => {
        setSubmitting(false);
        if (!ack?.ok) {
          setSubmitError(ack?.error ?? 'Submission rejected by server');
        }
      },
    );
  };

  if (missingSession) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--bg-canvas)] p-6 text-center space-y-4">
        <p className="text-sm text-[var(--text-secondary)]">
          {locale === 'th'
            ? 'ยังไม่ได้ยืนยันทีมสำหรับห้องแข่งขันนี้'
            : 'No active team session for this competition.'}
        </p>
        <Link href="/play">
          <Button variant="primary">
            {locale === 'th' ? 'ไปหน้าเข้าร่วมการแข่งขัน' : 'Go to Join Page'}
          </Button>
        </Link>
      </div>
    );
  }

  const team = state?.team;
  const question = state?.currentQuestion;
  const displayMode: MobileOptionDisplayMode =
    question?.mobileOptionDisplayMode ?? 'LETTER_ONLY';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col bg-[var(--bg-canvas)] sm:my-4 sm:rounded-[20px] sm:border sm:border-[var(--border-subtle)] sm:shadow-[var(--shadow-floating)] overflow-hidden">
        {/* Compact Header (52px) */}
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold">
              {team ? `${team.teamName}` : 'Connecting...'}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <StatusBadge
              tone={connected ? 'success' : 'warning'}
              icon={connected ? 'online' : 'offline'}
            >
              {connected ? 'Online' : 'Offline'}
            </StatusBadge>
            {question && (
              <span className="qa-tabular rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--accent-primary-text)]">
                Q{String(question.questionNumber).padStart(2, '0')}
              </span>
            )}
            <ThemeToggle compact />
            <LanguageSwitcher compact />
          </div>
        </header>

        <main className="flex flex-1 flex-col justify-between p-4">
          {/* Strike 1 Anti-Cheat Warning Banner (does not lock or deduct score) */}
          {!team?.isLocked &&
            (warningNotice || (team?.violationCount ?? 0) > 0) && (
              <div className="mb-3 flex items-start gap-2.5 rounded-[12px] border border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] px-3 py-2.5 text-xs text-[var(--status-warning-text)]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]" />
                <div>
                  <div className="font-bold">
                    {locale === 'th'
                      ? `คำเตือนการสลับหน้าจอ (ครั้งที่ ${warningNotice?.strikeNumber ?? team?.violationCount ?? 1}/${warningNotice?.strikeLimit ?? team?.antiCheatStrikeLimit ?? 2})`
                      : `Focus Warning (Strike ${warningNotice?.strikeNumber ?? team?.violationCount ?? 1}/${warningNotice?.strikeLimit ?? team?.antiCheatStrikeLimit ?? 2})`}
                  </div>
                  <div className="text-[11px] opacity-90">
                    {locale === 'th'
                      ? 'กรุณาเปิดหน้าจอแข่งขันค้างไว้ หากสลับแท็บหรือออกจากหน้าอีกครั้ง ระบบจะล็อกทีมชั่วคราว'
                      : 'Please keep this competition screen active. Another violation will temporarily lock your team.'}
                  </div>
                </div>
              </div>
            )}

          {/* P11: Reconnecting */}
          {!connected ? (
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] p-6 text-center">
              <WifiOff className="mx-auto h-14 w-14 text-[var(--status-warning)]" />
              <div className="text-lg font-bold text-[var(--status-warning-text)]">
                {t.player.reconnecting}
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                {t.player.reconnectingSub}
              </p>
            </div>
          ) : team?.isLocked ? (
            /* P10: Team Locked */
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-6 text-center">
              <Lock className="mx-auto h-14 w-14 text-[var(--status-danger)]" />
              <div className="text-lg font-bold text-[var(--status-danger-text)]">
                {t.player.teamLocked}
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                {team.lockedReason || t.player.teamLockedSub}
              </p>
            </div>
          ) : state?.isPaused ? (
            /* Competition Paused */
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] p-6 text-center">
              <PauseCircle className="mx-auto h-14 w-14 text-[var(--status-warning)]" />
              <div className="text-lg font-bold text-[var(--status-warning-text)]">
                {locale === 'th' ? 'การแข่งขันถูกพักชั่วคราว' : 'Competition Paused'}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {state.pauseReason || 'Waiting for referee to resume...'}
              </p>
            </div>
          ) : !state || state.phase === 'WAITING' || state.phase === 'ROUND_INTRO' ? (
            /* P3: Waiting Room */
            <div className="my-auto space-y-4 text-center py-8">
              <StatusBadge tone="success" icon="online" className="px-4 py-1.5">
                {team?.teamCode} • Ready
              </StatusBadge>
              <h1 className="text-lg font-bold">{state?.competition.title}</h1>
              <p className="text-sm text-[var(--text-secondary)]">
                {state?.phase === 'ROUND_INTRO' && state.currentRound
                  ? `${state.currentRound.title} — ${locale === 'th' ? 'เตรียมพร้อมเริ่มข้อที่ 1' : 'Get ready for Question 1'}`
                  : locale === 'th'
                    ? 'เชื่อมต่อสำเร็จแล้ว — รอกรรมการเริ่มการแข่งขัน'
                    : 'Connected — Waiting for the referee to start the competition.'}
              </p>
            </div>
          ) : state.phase === 'QUESTION_DISPLAYED' ? (
            /* P4: Ready Screen (Two-Step: buttons NOT enabled before START TIMER!) */
            <div className="my-auto space-y-4 text-center py-10">
              <Clock className="mx-auto h-14 w-14 text-[var(--accent-primary)]" />
              <StatusBadge tone="primary" className="px-4 py-1.5 text-sm">
                {question
                  ? `Question ${question.questionNumber} / ${question.totalQuestionsInRound}`
                  : 'Get Ready'}
              </StatusBadge>
              <h2 className="text-lg font-bold">
                {locale === 'th'
                  ? 'ดูโจทย์บนจอใหญ่ — เตรียมพร้อม'
                  : 'Look at the Stage Projector — Get Ready'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {locale === 'th'
                  ? 'ปุ่มเลือกคำตอบจะเปิดเมื่อกรรมการกด START TIMER'
                  : 'Answer buttons will unlock as soon as the referee starts the timer.'}
              </p>
            </div>
          ) : state.phase === 'TIMER_RUNNING' &&
            state.currentRound?.format === 'SIMULTANEOUS_QUIZ' &&
            question ? (
            state.myAnswer?.status === 'SUBMITTED' ? (
              /* P6: Answer Submitted (Immutable) */
              <div className="my-auto space-y-4 text-center py-8">
                <CheckCircle2 className="mx-auto h-16 w-16 text-[var(--status-success)]" />
                <div className="inline-flex rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-5 py-2 text-lg font-bold text-[var(--status-success-text)]">
                  Option {state.myAnswer.selectedOptionKey}
                </div>
                <p className="text-base font-semibold">{t.player.answerSubmitted}</p>
                <div className="mx-auto max-w-xs pt-2">
                  <ServerCountdownTimer
                    remainingSec={remainingSec}
                    totalSec={question.timeLimitSec}
                    variant="player"
                    label="Time Remaining"
                  />
                </div>
              </div>
            ) : (
              /* P5: Simultaneous Answer (Configurable LETTER_ONLY / LETTER_AND_TEXT + Confirm) */
              <>
                <div className="space-y-4">
                  <ServerCountdownTimer
                    remainingSec={remainingSec}
                    totalSec={question.timeLimitSec}
                    variant="player"
                    label={`${state.currentRound.title} • Q${question.questionNumber}/${question.totalQuestionsInRound}`}
                  />

                  {submitError && (
                    <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-2.5 text-xs text-[var(--status-danger-text)]">
                      {submitError}
                    </div>
                  )}

                  <div
                    className={
                      displayMode === 'LETTER_ONLY'
                        ? 'grid grid-cols-2 gap-3 pt-2'
                        : 'space-y-2.5 pt-1'
                    }
                  >
                    {question.options.map((opt) => {
                      const isSel = selectedKey === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setSelectedKey(opt.key)}
                          className={[
                            'qa-focus flex items-center rounded-[12px] border transition-colors cursor-pointer',
                            displayMode === 'LETTER_ONLY'
                              ? 'min-h-[92px] justify-center text-3xl font-bold'
                              : 'w-full min-h-[64px] gap-3.5 px-4 py-3 text-left text-base',
                            isSel
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--border-strong)]',
                          ].join(' ')}
                        >
                          <span
                            className={[
                              'inline-flex shrink-0 items-center justify-center rounded-[8px] font-bold',
                              displayMode === 'LETTER_ONLY'
                                ? 'text-3xl'
                                : 'h-9 w-9 bg-[var(--bg-surface)] text-base text-[var(--accent-primary-text)]',
                            ].join(' ')}
                          >
                            {opt.key}
                          </span>
                          {displayMode === 'LETTER_AND_TEXT' && opt.text && (
                            <MathContentRenderer content={opt.text} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 pt-3 border-t border-[var(--border-subtle)]">
                  <Button
                    variant="primary"
                    size="xl"
                    fullWidth
                    isLoading={submitting}
                    disabled={!selectedKey}
                    onClick={handleConfirmAnswer}
                  >
                    {selectedKey
                      ? `${t.player.confirmAnswer} (${selectedKey})`
                      : t.player.confirmAnswer}
                  </Button>
                </div>
              </>
            )
          ) : state.currentRound?.format === 'BUZZER_BATTLE' &&
            (state.phase === 'BUZZER_OPEN' ||
              state.phase === 'BUZZER_WINNER' ||
              state.phase === 'BUZZER_CLOSED') ? (
            /* Round 2 VERBAL Only — Zero Mobile Answer Input! */
            state.buzzerState?.playerStatus === 'ELIMINATED' ? (
              <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-6 text-center">
                <XCircle className="mx-auto h-14 w-14 text-[var(--status-danger)]" />
                <div className="text-base font-bold text-[var(--status-danger-text)]">
                  {t.player.eliminated}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Buzzer is disabled for your team on this question only.
                </p>
              </div>
            ) : state.buzzerState?.playerStatus === 'BUZZER_OPEN' ? (
              <div className="my-auto flex flex-col items-center gap-6 py-6 text-center">
                <StatusBadge tone="primary" icon="live" className="px-4 py-1.5 text-sm">
                  {t.player.buzzerOpen} • Cycle #{state.buzzerState.cycleNumber}
                </StatusBadge>
                <button
                  type="button"
                  disabled={buzzing}
                  onClick={handleBuzz}
                  className="qa-focus flex h-56 w-56 flex-col items-center justify-center gap-2 rounded-full border-4 border-[var(--accent-primary-border)] bg-[var(--accent-primary)] text-white shadow-[var(--shadow-floating)] active:scale-95 transition-transform cursor-pointer disabled:opacity-60"
                >
                  <Bell className="h-12 w-12" aria-hidden="true" />
                  <span className="text-4xl font-extrabold tracking-wider">
                    BUZZ
                  </span>
                </button>
                <p className="text-xs text-[var(--text-secondary)]">
                  Round 2: Verbal Answer Only — Tap immediately!
                </p>
              </div>
            ) : state.buzzerState?.playerStatus === 'YOU_WON' ? (
              <div className="my-auto space-y-4 rounded-[16px] border-2 border-[var(--status-success)] bg-[var(--status-success-soft)] p-6 text-center">
                <Trophy className="mx-auto h-14 w-14 text-[var(--status-success)]" />
                <div className="text-3xl font-extrabold text-[var(--status-success-text)]">
                  {t.player.youWon}
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {t.player.youWonSub}
                </p>
              </div>
            ) : state.buzzerState?.playerStatus === 'NOT_SELECTED' ? (
              <div className="my-auto space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
                <StatusBadge tone="neutral" className="px-4 py-1.5 text-sm">
                  {t.player.notSelected}
                </StatusBadge>
                <div className="text-lg font-bold">
                  {state.buzzerState.winnerTeamName ?? 'Another Team'}
                </div>
                <p className="text-sm text-[var(--text-secondary)]">
                  {t.player.notSelectedSub}
                </p>
              </div>
            ) : (
              <div className="my-auto space-y-4 text-center py-10">
                <Clock className="mx-auto h-14 w-14 text-[var(--text-secondary)]" />
                <StatusBadge tone="neutral" className="px-4 py-1.5 text-sm">
                  {t.player.buzzerClosed}
                </StatusBadge>
                <p className="text-sm text-[var(--text-secondary)]">
                  Waiting for referee to open or reopen the buzzer.
                </p>
              </div>
            )
          ) : state.phase === 'TIMER_FINISHED' ? (
            <div className="my-auto space-y-3 text-center py-10">
              <Clock className="mx-auto h-14 w-14 text-[var(--status-warning)]" />
              <div className="text-xl font-bold">
                {locale === 'th' ? 'หมดเวลา!' : "Time's Up!"}
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                {state.myAnswer?.status === 'SUBMITTED'
                  ? `Submitted Option ${state.myAnswer.selectedOptionKey} — Waiting for answer reveal.`
                  : 'No answer submitted — Waiting for answer reveal.'}
              </p>
            </div>
          ) : state.phase === 'ANSWER_REVEALED' ? (
            <div className="my-auto space-y-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
              {state.myAnswer?.isCorrect ? (
                <CheckCircle2 className="mx-auto h-16 w-16 text-[var(--status-success)]" />
              ) : (
                <XCircle className="mx-auto h-16 w-16 text-[var(--status-danger)]" />
              )}
              <div className="text-xl font-bold">
                {state.myAnswer?.isCorrect
                  ? locale === 'th'
                    ? 'ตอบถูกต้อง!'
                    : 'Correct!'
                  : state.myAnswer?.status === 'UNANSWERED'
                    ? locale === 'th'
                      ? 'ไม่ได้ส่งคำตอบ'
                      : 'Unanswered'
                    : locale === 'th'
                      ? 'ตอบไม่ถูกต้อง'
                      : 'Incorrect'}
              </div>
              <div className="flex justify-center gap-2">
                <StatusBadge tone="success">
                  Answer: {question?.correctOptionKey ?? '—'}
                </StatusBadge>
                {typeof state.myAnswer?.pointsAwarded === 'number' && (
                  <StatusBadge
                    tone={state.myAnswer.pointsAwarded >= 0 ? 'primary' : 'danger'}
                  >
                    {state.myAnswer.pointsAwarded >= 0 ? '+' : ''}
                    {state.myAnswer.pointsAwarded} PTS
                  </StatusBadge>
                )}
              </div>
            </div>
          ) : state.phase === 'LEADERBOARD' || state.phase === 'FINISHED' ? (
            /* P12: Competition Finished / Leaderboard */
            <div className="my-auto space-y-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
              <Trophy className="mx-auto h-14 w-14 text-[var(--status-warning)]" />
              <div className="text-lg font-bold">
                {state.phase === 'FINISHED'
                  ? locale === 'th'
                    ? 'จบการแข่งขันแล้ว'
                    : 'Competition Finished'
                  : locale === 'th'
                    ? 'กำลังแสดงตารางคะแนนบนจอใหญ่'
                    : 'Leaderboard Displayed on Stage'}
              </div>
              {team && (
                <div className="qa-tabular text-3xl font-extrabold text-[var(--accent-primary-text)]">
                  {team.totalScore} PTS
                </div>
              )}
            </div>
          ) : (
            <div className="my-auto text-center text-sm text-[var(--text-secondary)]">
              Phase: {state.phase}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
