'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  Lock,
  WifiOff,
  Trophy,
  XCircle,
  Clock,
  Bell,
} from 'lucide-react';
import {
  Button,
  StatusBadge,
  MathContentRenderer,
  ServerCountdownTimer,
} from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LivePlayerRemote } from '@/components/live/LivePlayerRemote';
import { useI18n } from '@/lib/i18n';
import { SAMPLE_ROUND1_QUESTION } from '@/lib/preview-fixtures';

type PlayerDemoState =
  | 'R1_LETTER_ONLY'
  | 'R1_LETTER_AND_TEXT'
  | 'R1_SUBMITTED'
  | 'R2_BUZZER_OPEN'
  | 'R2_BUZZER_CLOSED'
  | 'R2_YOU_WON'
  | 'R2_NOT_SELECTED'
  | 'R2_ELIMINATED'
  | 'LOCKED'
  | 'RECONNECTING';

export default function PlayerRemoteShellPage() {
  const params = useParams<{ competitionId: string }>();
  if (params.competitionId && params.competitionId !== 'demo') {
    return <LivePlayerRemote competitionId={params.competitionId} />;
  }
  return <PlayerRemoteDemoShell />;
}

function PlayerRemoteDemoShell() {
  const { t } = useI18n();
  const [state, setState] = useState<PlayerDemoState>('R1_LETTER_AND_TEXT');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [submittedKey, setSubmittedKey] = useState<string>('B');

  const handleConfirm = () => {
    if (!selectedKey) return;
    setSubmittedKey(selectedKey);
    setState('R1_SUBMITTED');
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* M1-Only State Preview Bar */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1">
            <Link
              href="/"
              className="rounded bg-[var(--bg-elevated)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              ← QA
            </Link>
            {(
              [
                ['R1_LETTER_ONLY', 'R1: Letter'],
                ['R1_LETTER_AND_TEXT', 'R1: Letter+Text'],
                ['R2_BUZZER_OPEN', 'R2: Open'],
                ['R2_BUZZER_CLOSED', 'R2: Closed'],
                ['R2_YOU_WON', 'R2: You Won'],
                ['R2_NOT_SELECTED', 'R2: Not Selected'],
                ['R2_ELIMINATED', 'R2: Eliminated'],
                ['LOCKED', 'Locked'],
                ['RECONNECTING', 'Reconnecting'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setState(key);
                  if (key.startsWith('R1_')) setSelectedKey(null);
                }}
                className={[
                  'rounded px-2 py-1 font-medium cursor-pointer',
                  state === key
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact />
            <LanguageSwitcher compact />
          </div>
        </div>
      </div>

      {/* Mobile-First Thumb-Zone Shell */}
      <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col bg-[var(--bg-canvas)] sm:my-4 sm:rounded-[20px] sm:border sm:border-[var(--border-subtle)] sm:shadow-[var(--shadow-floating)] overflow-hidden">
        <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[var(--text-primary)]">
              Alpha Science A
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge
              tone={state === 'RECONNECTING' ? 'warning' : 'success'}
              icon={state === 'RECONNECTING' ? 'offline' : 'online'}
            >
              {state === 'RECONNECTING' ? 'Offline' : 'Online'}
            </StatusBadge>
            <span className="qa-tabular rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-bold text-[var(--accent-primary-text)]">
              Q04
            </span>
          </div>
        </header>

        <main className="flex flex-1 flex-col justify-between p-4">
          {(state === 'R1_LETTER_ONLY' || state === 'R1_LETTER_AND_TEXT') && (
            <>
              <div className="space-y-4">
                <ServerCountdownTimer
                  remainingSec={24}
                  totalSec={45}
                  variant="player"
                  label="Round 1 • Question 4 / 15"
                />

                <div
                  className={
                    state === 'R1_LETTER_ONLY'
                      ? 'grid grid-cols-2 gap-3 pt-2'
                      : 'space-y-2.5 pt-1'
                  }
                >
                  {SAMPLE_ROUND1_QUESTION.options.map((opt) => {
                    const isSel = selectedKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSelectedKey(opt.key)}
                        className={[
                          'qa-focus flex items-center rounded-[12px] border transition-colors cursor-pointer',
                          state === 'R1_LETTER_ONLY'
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
                            state === 'R1_LETTER_ONLY'
                              ? 'text-3xl'
                              : 'h-9 w-9 bg-[var(--bg-surface)] text-base text-[var(--accent-primary-text)]',
                          ].join(' ')}
                        >
                          {opt.key}
                        </span>
                        {state === 'R1_LETTER_AND_TEXT' && (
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
                  disabled={!selectedKey}
                  onClick={handleConfirm}
                >
                  {selectedKey
                    ? `${t.player.confirmAnswer} (${selectedKey})`
                    : t.player.confirmAnswer}
                </Button>
              </div>
            </>
          )}

          {state === 'R1_SUBMITTED' && (
            <div className="my-auto space-y-4 text-center py-8">
              <CheckCircle2
                className="mx-auto h-16 w-16 text-[var(--status-success)]"
                aria-hidden="true"
              />
              <div className="inline-flex rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-5 py-2 text-lg font-bold text-[var(--status-success-text)]">
                Option {submittedKey}
              </div>
              <p className="text-base font-semibold text-[var(--text-primary)]">
                {t.player.answerSubmitted}
              </p>
            </div>
          )}

          {state === 'R2_BUZZER_OPEN' && (
            <div className="my-auto flex flex-col items-center gap-6 py-6 text-center">
              <StatusBadge tone="primary" icon="live" className="px-4 py-1.5 text-sm">
                {t.player.buzzerOpen}
              </StatusBadge>
              <button
                type="button"
                onClick={() => setState('R2_YOU_WON')}
                className="qa-focus flex h-56 w-56 flex-col items-center justify-center gap-2 rounded-full border-4 border-[var(--accent-primary-border)] bg-[var(--accent-primary)] text-white shadow-[var(--shadow-floating)] active:scale-95 transition-transform cursor-pointer"
              >
                <Bell className="h-12 w-12" aria-hidden="true" />
                <span className="text-4xl font-extrabold tracking-wider">
                  BUZZ
                </span>
              </button>
              <p className="text-xs text-[var(--text-secondary)]">
                Round 2: Verbal Answer Only — Tap immediately to claim answer right
              </p>
            </div>
          )}

          {state === 'R2_BUZZER_CLOSED' && (
            <div className="my-auto space-y-4 text-center py-10">
              <Clock
                className="mx-auto h-14 w-14 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <StatusBadge tone="neutral" className="px-4 py-1.5 text-sm">
                {t.player.buzzerClosed}
              </StatusBadge>
              <p className="text-sm text-[var(--text-secondary)]">
                Watch the stage projector and wait for the referee to open the buzzer.
              </p>
            </div>
          )}

          {state === 'R2_YOU_WON' && (
            <div className="my-auto space-y-4 rounded-[16px] border-2 border-[var(--status-success)] bg-[var(--status-success-soft)] p-6 text-center">
              <Trophy
                className="mx-auto h-14 w-14 text-[var(--status-success)]"
                aria-hidden="true"
              />
              <div className="text-3xl font-extrabold text-[var(--status-success-text)]">
                {t.player.youWon}
              </div>
              <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                {t.player.youWonSub}
              </p>
            </div>
          )}

          {state === 'R2_NOT_SELECTED' && (
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center">
              <StatusBadge tone="neutral" className="px-4 py-1.5 text-sm">
                {t.player.notSelected}
              </StatusBadge>
              <div className="text-lg font-bold text-[var(--text-primary)]">
                Quantum Minds
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                {t.player.notSelectedSub}
              </p>
            </div>
          )}

          {state === 'R2_ELIMINATED' && (
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-6 text-center">
              <XCircle
                className="mx-auto h-14 w-14 text-[var(--status-danger)]"
                aria-hidden="true"
              />
              <div className="text-base font-bold text-[var(--status-danger-text)]">
                {t.player.eliminated}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Buzzer is disabled for your team on this question only.
              </p>
            </div>
          )}

          {state === 'LOCKED' && (
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-6 text-center">
              <Lock
                className="mx-auto h-14 w-14 text-[var(--status-danger)]"
                aria-hidden="true"
              />
              <div className="text-lg font-bold text-[var(--status-danger-text)]">
                {t.player.teamLocked}
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                {t.player.teamLockedSub}
              </p>
            </div>
          )}

          {state === 'RECONNECTING' && (
            <div className="my-auto space-y-3 rounded-[16px] border border-[var(--status-warning-border)] bg-[var(--status-warning-soft)] p-6 text-center">
              <WifiOff
                className="mx-auto h-14 w-14 text-[var(--status-warning)]"
                aria-hidden="true"
              />
              <div className="text-lg font-bold text-[var(--status-warning-text)]">
                {t.player.reconnecting}
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                {t.player.reconnectingSub}
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
