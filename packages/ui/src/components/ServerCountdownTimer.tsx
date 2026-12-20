import React from 'react';
import { Clock } from 'lucide-react';

export interface ServerCountdownTimerProps {
  remainingSec: number;
  totalSec: number;
  variant?: 'host' | 'referee' | 'player';
  label?: string;
}

export function ServerCountdownTimer({
  remainingSec,
  totalSec,
  variant = 'referee',
  label,
}: ServerCountdownTimerProps) {
  const safeTotal = Math.max(1, totalSec);
  const clamped = Math.max(0, Math.min(remainingSec, safeTotal));
  const pct = (clamped / safeTotal) * 100;

  const isDanger = clamped <= 5;
  const isWarning = !isDanger && clamped <= 10;

  const textColor = isDanger
    ? 'text-[var(--status-danger)]'
    : isWarning
      ? 'text-[var(--status-warning)]'
      : 'text-[var(--text-primary)]';

  const barColor = isDanger
    ? 'bg-[var(--status-danger)]'
    : isWarning
      ? 'bg-[var(--status-warning)]'
      : 'bg-[var(--accent-primary)]';

  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  if (variant === 'host') {
    return (
      <div className="flex items-center gap-4">
        <div
          className={`qa-tabular flex items-center gap-2.5 font-bold tracking-tight ${textColor}`}
          style={{ fontSize: 'clamp(2rem, 1.5rem + 2vw, 3.5rem)' }}
          aria-live="polite"
        >
          <Clock className="h-8 w-8 shrink-0 opacity-80" aria-hidden="true" />
          <span>{formatted}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {label ?? 'Timer'}
        </span>
        <span
          className={`qa-tabular font-bold ${variant === 'player' ? 'text-xl' : 'text-2xl'} ${textColor}`}
          aria-live="polite"
        >
          {formatted}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
        <div
          className={`h-full rounded-full transition-[width] duration-200 ease-out ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
