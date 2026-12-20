'use client';

import React from 'react';
import { Languages } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, toggleLocale } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label="Switch language between Thai and English"
      className="qa-control qa-focus inline-flex min-h-10 items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] cursor-pointer transition-colors"
    >
      <Languages className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
      <span>{compact ? locale.toUpperCase() : locale === 'th' ? 'TH | EN' : 'EN | TH'}</span>
    </button>
  );
}
