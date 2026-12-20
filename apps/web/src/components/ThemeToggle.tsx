'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme';
import { useI18n } from '@/lib/i18n';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { locale } = useI18n();

  const isDark = resolvedTheme === 'dark';
  const label = isDark
    ? locale === 'th'
      ? 'โหมดสว่าง'
      : 'Light'
    : locale === 'th'
      ? 'โหมดมืด'
      : 'Dark';

  const ariaLabel = isDark
    ? locale === 'th'
      ? 'สลับเป็นโหมดสว่าง'
      : 'Switch to light mode'
    : locale === 'th'
      ? 'สลับเป็นโหมดมืด'
      : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      title={ariaLabel}
      className="qa-control qa-focus inline-flex min-h-10 items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] cursor-pointer transition-colors"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--status-warning)] shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
      )}
      {!compact && <span>{label}</span>}
    </button>
  );
}
