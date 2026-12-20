'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Play,
  Pause,
  Check,
  X,
  RotateCcw,
  Bell,
  ListOrdered,
  Users,
  Monitor,
  ShieldAlert,
  WifiOff,
  Lock,
  Eye,
} from 'lucide-react';
import {
  Button,
  SurfaceCard,
  StatusBadge,
  MathContentRenderer,
  DrawerDialog,
  ServerCountdownTimer,
} from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LiveRefereeConsole } from '@/components/live/LiveRefereeConsole';
import { useI18n } from '@/lib/i18n';
import {
  SAMPLE_ROUND1_QUESTION,
  SAMPLE_ROUND2_QUESTION,
} from '@/lib/preview-fixtures';

type DemoRound = 'ROUND_1' | 'ROUND_2';
type DemoBuzzerState = 'CLOSED' | 'OPEN' | 'WINNER' | 'JUDGED_CORRECT' | 'JUDGED_INCORRECT';

export default function RefereeResponsiveConsolePage() {
  const params = useParams<{ competitionId: string }>();
  if (params.competitionId && params.competitionId !== 'demo') {
    return <LiveRefereeConsole competitionId={params.competitionId} />;
  }
  return <RefereeDemoShell />;
}

function RefereeDemoShell() {
  const { t } = useI18n();

  const [round, setRound] = useState<DemoRound>('ROUND_2');
  const [isPaused, setIsPaused] = useState(false);
  const [r1Running, setR1Running] = useState(false);
  const [buzzerState, setBuzzerState] = useState<DemoBuzzerState>('WINNER');
  const [cycleNumber, setCycleNumber] = useState(1);
  const [eliminatedTeams, setEliminatedTeams] = useState<string[]>([
    'Vector Force',
  ]);
  const [judgingLock, setJudgingLock] = useState(false);

  const [queueDrawerOpen, setQueueDrawerOpen] = useState(false);
  const [teamsDrawerOpen, setTeamsDrawerOpen] = useState(false);
  const [rightTab, setRightTab] = useState<'teams' | 'alerts'>('teams');

  const handleJudge = (result: 'CORRECT' | 'INCORRECT') => {
    if (judgingLock || buzzerState !== 'WINNER') return;
    setJudgingLock(true);
    setTimeout(() => {
      if (result === 'CORRECT') {
        setBuzzerState('JUDGED_CORRECT');
      } else {
        setBuzzerState('JUDGED_INCORRECT');
        setEliminatedTeams((prev) =>
          prev.includes('Quantum Minds') ? prev : [...prev, 'Quantum Minds'],
        );
      }
      setJudgingLock(false);
    }, 250);
  };

  const handleReopenBuzzer = () => {
    setCycleNumber((n) => n + 1);
    setBuzzerState('OPEN');
  };

  const renderQuestionQueueContent = () => (
    <div className="space-y-2">
      <div className="mb-3 flex gap-2">
        <Button
          size="sm"
          variant={round === 'ROUND_1' ? 'primary' : 'secondary'}
          fullWidth
          onClick={() => setRound('ROUND_1')}
        >
          Round 1 (Quiz)
        </Button>
        <Button
          size="sm"
          variant={round === 'ROUND_2' ? 'primary' : 'secondary'}
          fullWidth
          onClick={() => setRound('ROUND_2')}
        >
          Round 2 (Buzzer)
        </Button>
      </div>
      {[1, 2, 3, 4, 5].map((num) => {
        const isCurrent =
          (round === 'ROUND_1' && num === 4) ||
          (round === 'ROUND_2' && num === 2);
        const isDone =
          (round === 'ROUND_1' && num < 4) || (round === 'ROUND_2' && num < 2);
        return (
          <div
            key={num}
            className={[
              'flex items-center justify-between rounded-[8px] border px-3 py-2.5 text-sm',
              isCurrent
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--text-primary)] font-semibold'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
            ].join(' ')}
          >
            <span>Question #{num}</span>
            <StatusBadge
              tone={isCurrent ? 'primary' : isDone ? 'success' : 'neutral'}
            >
              {isCurrent ? 'ACTIVE' : isDone ? 'DONE' : 'NEXT'}
            </StatusBadge>
          </div>
        );
      })}
    </div>
  );

  const renderTeamsAlertsContent = () => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 rounded-[8px] bg-[var(--bg-canvas)] p-1 border border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setRightTab('teams')}
          className={[
            'min-h-9 rounded-[6px] text-xs font-semibold cursor-pointer',
            rightTab === 'teams'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]',
          ].join(' ')}
        >
          Teams (5)
        </button>
        <button
          type="button"
          onClick={() => setRightTab('alerts')}
          className={[
            'min-h-9 rounded-[6px] text-xs font-semibold cursor-pointer',
            rightTab === 'alerts'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]',
          ].join(' ')}
        >
          Alerts (3)
        </button>
      </div>

      {rightTab === 'teams' ? (
        <div className="space-y-2">
          {[
            { name: 'Alpha Science A', score: 220, online: true, locked: false },
            { name: 'Quantum Minds', score: 190, online: true, locked: false },
            { name: 'Euler Squad', score: 180, online: false, locked: false },
            { name: 'Photon Riders', score: 150, online: true, locked: true },
            { name: 'Vector Force', score: 140, online: true, locked: false },
          ].map((tm) => (
            <div
              key={tm.name}
              className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {tm.name}
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <StatusBadge
                    tone={tm.online ? 'success' : 'warning'}
                    icon={tm.online ? 'online' : 'offline'}
                  >
                    {tm.online ? 'Online' : 'Offline'}
                  </StatusBadge>
                  {tm.locked && (
                    <StatusBadge tone="danger" icon="locked">
                      LOCKED
                    </StatusBadge>
                  )}
                </div>
              </div>
              <span className="qa-tabular text-base font-bold text-[var(--text-primary)]">
                {tm.score}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5 text-xs">
          <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--status-danger-text)]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Anti-Cheat • Strike 2 (LOCKED)</span>
            </div>
            <p className="text-[var(--text-primary)]">
              Photon Riders — TAB_HIDDEN (2nd occurrence). Unlock requires reason.
            </p>
          </div>
          <div className="rounded-[8px] border border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--status-warning-text)]">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Connectivity • Not a Strike</span>
            </div>
            <p className="text-[var(--text-primary)]">
              Euler Squad — SOCKET_DISCONNECTED (Logged only, 0 strike added).
            </p>
          </div>
          <div className="rounded-[8px] border border-[var(--accent-purple-border)] bg-[var(--accent-purple-soft)] p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-purple-text)]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Session Event</span>
            </div>
            <p className="text-[var(--text-primary)]">
              Alpha Science A — SESSION_RESUMED seamlessly.
            </p>
          </div>
          <p className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
            {t.referee.browserLimitNote}
          </p>
        </div>
      )}
    </div>
  );

  const renderPrimaryActions = () => {
    if (round === 'ROUND_1') {
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
          <Button
            variant={r1Running ? 'warning' : 'primary'}
            size="lg"
            fullWidth
            leftIcon={r1Running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            onClick={() => setR1Running((v) => !v)}
          >
            {r1Running ? 'FINISH TIMER' : t.referee.startTimer}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            leftIcon={<Eye className="h-4 w-4" />}
            onClick={() => setR1Running(false)}
          >
            {t.referee.revealAnswer}
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="success"
            size="xl"
            fullWidth
            isLoading={judgingLock}
            disabled={buzzerState !== 'WINNER'}
            leftIcon={<Check className="h-5 w-5" />}
            onClick={() => handleJudge('CORRECT')}
          >
            {t.referee.correct}
          </Button>
          <Button
            variant="danger"
            size="xl"
            fullWidth
            isLoading={judgingLock}
            disabled={buzzerState !== 'WINNER'}
            leftIcon={<X className="h-5 w-5" />}
            onClick={() => handleJudge('INCORRECT')}
          >
            {t.referee.incorrect}
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            leftIcon={<Bell className="h-4 w-4" />}
            onClick={() => setBuzzerState(buzzerState === 'OPEN' ? 'WINNER' : 'OPEN')}
          >
            {buzzerState === 'OPEN' ? 'SIMULATE BUZZ WINNER' : t.referee.openBuzzer}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={handleReopenBuzzer}
          >
            {t.referee.reopenBuzzer} (#{cycleNumber + 1})
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Global Top Status Strip (Sticky) */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/"
            className="rounded-[6px] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            QA
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold sm:text-base">
                {t.referee.title}
              </h1>
              <StatusBadge
                tone={isPaused ? 'warning' : 'success'}
                icon={isPaused ? 'paused' : 'live'}
              >
                {isPaused ? 'PAUSED' : 'LIVE'}
              </StatusBadge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="success" icon="online" className="hidden sm:inline-flex">
            {t.referee.hostOnline}
          </StatusBadge>

          <Button
            variant="secondary"
            size="sm"
            className="xl:hidden"
            leftIcon={<ListOrdered className="h-4 w-4" />}
            onClick={() => setQueueDrawerOpen(true)}
          >
            {t.referee.questionQueue}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            leftIcon={<Users className="h-4 w-4" />}
            onClick={() => setTeamsDrawerOpen(true)}
          >
            Teams (3!)
          </Button>

          <Button
            variant={isPaused ? 'success' : 'warning'}
            size="sm"
            leftIcon={isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            onClick={() => setIsPaused((p) => !p)}
          >
            {isPaused ? t.referee.resume : t.referee.pause}
          </Button>

          <Link href="/host/demo" className="hidden md:inline-flex">
            <Button variant="ghost" size="sm" leftIcon={<Monitor className="h-4 w-4" />}>
              Host
            </Button>
          </Link>
          <ThemeToggle compact />
          <LanguageSwitcher compact />
        </div>
      </header>

      {/* Responsive Workspace Grid */}
      <div className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-3 pb-52 sm:p-4 lg:grid-cols-[1fr_300px] lg:pb-4 xl:grid-cols-[260px_1fr_320px]">
        <aside className="hidden xl:block">
          <SurfaceCard level="surface" padding="md" className="sticky top-[72px]">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.referee.questionQueue}
            </h2>
            {renderQuestionQueueContent()}
          </SurfaceCard>
        </aside>

        <main className="min-w-0 space-y-4">
          <SurfaceCard level="surface" padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={round === 'ROUND_2' ? 'purple' : 'primary'}>
                  {round === 'ROUND_2'
                    ? `ROUND 2 • BUZZER (VERBAL) • Cycle #${cycleNumber}`
                    : 'ROUND 1 • SIMULTANEOUS QUIZ'}
                </StatusBadge>
                <span className="text-xs text-[var(--text-secondary)]">
                  {round === 'ROUND_2'
                    ? `${SAMPLE_ROUND2_QUESTION.subject} (+${SAMPLE_ROUND2_QUESTION.points})`
                    : `${SAMPLE_ROUND1_QUESTION.subject} (+${SAMPLE_ROUND1_QUESTION.points})`}
                </span>
              </div>
              {round === 'ROUND_2' && (
                <StatusBadge
                  tone={
                    buzzerState === 'WINNER'
                      ? 'warning'
                      : buzzerState === 'JUDGED_CORRECT'
                        ? 'success'
                        : buzzerState === 'JUDGED_INCORRECT'
                          ? 'danger'
                          : 'primary'
                  }
                >
                  {buzzerState}
                </StatusBadge>
              )}
            </div>

            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-base leading-relaxed">
              <MathContentRenderer
                content={
                  round === 'ROUND_2'
                    ? SAMPLE_ROUND2_QUESTION.prompt
                    : SAMPLE_ROUND1_QUESTION.prompt
                }
              />
            </div>

            <div className="rounded-[10px] border border-[var(--status-success-border)] bg-[var(--status-success-soft)] p-3.5">
              <div className="text-xs font-semibold text-[var(--status-success-text)]">
                {t.referee.answerKey}
              </div>
              <div className="mt-1 text-sm font-medium text-[var(--text-primary)]">
                {round === 'ROUND_2' ? (
                  <MathContentRenderer
                    content={SAMPLE_ROUND2_QUESTION.referenceAnswer}
                  />
                ) : (
                  <span>
                    Option {SAMPLE_ROUND1_QUESTION.correctKey} —{' '}
                    <MathContentRenderer
                      content={SAMPLE_ROUND1_QUESTION.explanation}
                    />
                  </span>
                )}
              </div>
            </div>

            {round === 'ROUND_1' ? (
              <ServerCountdownTimer
                remainingSec={r1Running ? 22 : 45}
                totalSec={45}
                variant="referee"
                label="Server Timer • Submitted 14 / 20 Teams"
              />
            ) : (
              <div className="space-y-3">
                {buzzerState === 'WINNER' && (
                  <div className="rounded-[10px] border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] p-3.5">
                    <div className="text-xs font-semibold text-[var(--accent-primary-text)]">
                      BUZZER WINNER (WAITING FOR VERBAL ANSWER)
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="text-lg font-bold text-[var(--text-primary)]">
                        Quantum Minds
                      </span>
                      <span className="qa-tabular text-xs text-[var(--text-secondary)]">
                        Reaction: 412 ms • Cycle #{cycleNumber}
                      </span>
                    </div>
                  </div>
                )}

                <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <div className="text-xs font-medium text-[var(--text-secondary)]">
                    {t.referee.eliminatedTitle}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {eliminatedTeams.map((team) => (
                      <StatusBadge key={team} tone="danger" icon="danger">
                        {team}
                      </StatusBadge>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </SurfaceCard>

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
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {t.referee.teamsAlerts}
            </h2>
            {renderTeamsAlertsContent()}
          </SurfaceCard>
        </aside>
      </div>

      {/* Mobile & Tablet Portrait Sticky Primary Action Dock */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-floating)] lg:hidden">
        <div className="mx-auto max-w-2xl">{renderPrimaryActions()}</div>
      </div>

      <DrawerDialog
        open={queueDrawerOpen}
        onClose={() => setQueueDrawerOpen(false)}
        title={t.referee.questionQueue}
        side="left"
      >
        {renderQuestionQueueContent()}
      </DrawerDialog>

      <DrawerDialog
        open={teamsDrawerOpen}
        onClose={() => setTeamsDrawerOpen(false)}
        title={t.referee.teamsAlerts}
        side="right"
      >
        {renderTeamsAlertsContent()}
      </DrawerDialog>
    </div>
  );
}
