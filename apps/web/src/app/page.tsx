'use client';

import React from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Sliders,
  Monitor,
  Smartphone,
  ArrowRight,
  Sigma,
  ShieldCheck,
} from 'lucide-react';
import {
  SurfaceCard,
  StatusBadge,
  MathContentRenderer,
} from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useI18n } from '@/lib/i18n';
import { SAMPLE_ROUND1_QUESTION } from '@/lib/preview-fixtures';

const TOKENS = [
  { name: 'Canvas', cssVar: 'var(--bg-canvas)' },
  { name: 'Surface', cssVar: 'var(--bg-surface)' },
  { name: 'Elevated', cssVar: 'var(--bg-elevated)' },
  { name: 'Primary', cssVar: 'var(--accent-primary)' },
  { name: 'Success', cssVar: 'var(--status-success)' },
  { name: 'Warning', cssVar: 'var(--status-warning)' },
  { name: 'Danger', cssVar: 'var(--status-danger)' },
  { name: 'Purple', cssVar: 'var(--accent-purple)' },
];

export default function HomePage() {
  const { t } = useI18n();

  const surfaces = [
    {
      href: '/admin',
      title: t.surfaces.admin,
      desc: t.surfaces.adminDesc,
      badge: 'Desktop',
      tone: 'primary' as const,
      icon: LayoutDashboard,
    },
    {
      href: '/referee',
      title: t.surfaces.referee,
      desc: t.surfaces.refereeDesc,
      badge: 'Responsive',
      tone: 'purple' as const,
      icon: Sliders,
    },
    {
      href: '/host/demo',
      title: t.surfaces.host,
      desc: t.surfaces.hostDesc,
      badge: '16:9 Projector',
      tone: 'success' as const,
      icon: Monitor,
    },
    {
      href: '/play',
      title: t.surfaces.player,
      desc: t.surfaces.playerDesc,
      badge: 'Mobile First',
      tone: 'warning' as const,
      icon: Smartphone,
    },
  ];

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] font-bold text-white">
              QA
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight">{t.brand}</h1>
                <StatusBadge tone="primary" icon="dot">
                  {t.milestoneBadge}
                </StatusBadge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{t.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Featured Event Banner: BIS TALENTS ครั้งที่ 17 */}
        <SurfaceCard
          level="surface"
          padding="md"
          className="flex flex-col items-center gap-5 border-[var(--accent-primary-border)] sm:flex-row sm:items-center"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/bis-talents-17-poster.jpg"
            alt="โปสเตอร์งาน BIS TALENTS ครั้งที่ 17 (2026)"
            className="h-36 w-28 shrink-0 rounded-[12px] border border-[var(--border-strong)] object-cover shadow-[var(--shadow-card)]"
          />
          <div className="flex-1 space-y-2 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <StatusBadge tone="primary" icon="live">
                OFFICIAL EVENT • 23–24 ธ.ค. 2026
              </StatusBadge>
              <StatusBadge tone="neutral">Bachok Islamic School (BIS)</StatusBadge>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              BIS TALENTS ครั้งที่ 17 (2026)
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              “ONE STAGE, ENDLESS TALENTS — หนึ่งเวที หลากหลายศักยภาพ” • โรงเรียนอิสลามบาเจาะวิทยา อำเภอบันนังสตา จังหวัดยะลา
            </p>
          </div>
        </SurfaceCard>
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {surfaces.map((s) => {
            const Icon = s.icon;
            return (
              <Link key={s.href} href={s.href} className="group block">
                <SurfaceCard
                  level="surface"
                  padding="lg"
                  className="h-full transition-colors duration-150 group-hover:border-[var(--accent-primary)] group-hover:bg-[var(--bg-surface-hover)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--bg-elevated)] text-[var(--accent-primary)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <StatusBadge tone={s.tone}>{s.badge}</StatusBadge>
                  </div>
                  <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                    {s.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {s.desc}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary-text)]">
                    <span>{t.openSurface}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                </SurfaceCard>
              </Link>
            );
          })}
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SurfaceCard level="surface" padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sigma className="h-5 w-5 text-[var(--accent-purple)]" aria-hidden="true" />
                <h2 className="text-base font-semibold">
                  LaTeX (KaTeX) + Thai Typography Check
                </h2>
              </div>
              <StatusBadge tone="purple" icon="purple">
                Phase 1 Ready
              </StatusBadge>
            </div>
            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-base leading-relaxed">
              <MathContentRenderer content={SAMPLE_ROUND1_QUESTION.prompt} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {SAMPLE_ROUND1_QUESTION.options.map((opt) => (
                <div
                  key={opt.key}
                  className="flex items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-[var(--accent-primary-soft)] text-xs font-bold text-[var(--accent-primary-text)]">
                    {opt.key}
                  </span>
                  <MathContentRenderer content={opt.text} />
                </div>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard level="surface" padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[var(--status-success)]" aria-hidden="true" />
                <h2 className="text-base font-semibold">
                  BALANCED UI Tokens (Dark / Light)
                </h2>
              </div>
              <StatusBadge tone="success" icon="success">
                WCAG Contrast
              </StatusBadge>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TOKENS.map((tok) => (
                <div
                  key={tok.name}
                  className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
                >
                  <div
                    className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)]"
                    style={{ backgroundColor: tok.cssVar }}
                  />
                  <div className="mt-2 text-xs font-medium text-[var(--text-primary)]">
                    {tok.name}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-secondary)]">
                    Semantic Token
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>
        </section>
      </main>
    </div>
  );
}
