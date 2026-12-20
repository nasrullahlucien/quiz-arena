import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Radio,
  PauseCircle,
  Lock,
  Wifi,
  WifiOff,
  Sparkles,
  Circle,
} from 'lucide-react';

export type BadgeTone =
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple'
  | 'neutral';

export type BadgeIconKind =
  | 'live'
  | 'paused'
  | 'online'
  | 'offline'
  | 'locked'
  | 'success'
  | 'warning'
  | 'danger'
  | 'purple'
  | 'dot';

export interface StatusBadgeProps {
  tone?: BadgeTone;
  icon?: BadgeIconKind;
  children: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary:
    'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border-[var(--accent-primary-border)]',
  success:
    'bg-[var(--status-success-soft)] text-[var(--status-success-text)] border-[var(--status-success-border)]',
  warning:
    'bg-[var(--status-warning-soft)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]',
  danger:
    'bg-[var(--status-danger-soft)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]',
  purple:
    'bg-[var(--accent-purple-soft)] text-[var(--accent-purple-text)] border-[var(--accent-purple-border)]',
  neutral:
    'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
};

function renderIcon(kind?: BadgeIconKind) {
  const cls = 'h-3.5 w-3.5 shrink-0';
  switch (kind) {
    case 'live':
      return <Radio className={cls} aria-hidden="true" />;
    case 'paused':
      return <PauseCircle className={cls} aria-hidden="true" />;
    case 'online':
      return <Wifi className={cls} aria-hidden="true" />;
    case 'offline':
      return <WifiOff className={cls} aria-hidden="true" />;
    case 'locked':
      return <Lock className={cls} aria-hidden="true" />;
    case 'success':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'warning':
      return <AlertTriangle className={cls} aria-hidden="true" />;
    case 'danger':
      return <XCircle className={cls} aria-hidden="true" />;
    case 'purple':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'dot':
      return <Circle className="h-2.5 w-2.5 fill-current shrink-0" aria-hidden="true" />;
    default:
      return null;
  }
}

export function StatusBadge({
  tone = 'neutral',
  icon,
  children,
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      ].join(' ')}
    >
      {renderIcon(icon)}
      <span>{children}</span>
    </span>
  );
}
