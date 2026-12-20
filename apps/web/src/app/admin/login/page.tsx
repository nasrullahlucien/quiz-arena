'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn, AlertTriangle } from 'lucide-react';
import { Button, SurfaceCard, StatusBadge } from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { ApiError } from '@/lib/api';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const { locale } = useI18n();

  const isDev = process.env.NODE_ENV === 'development';
  const [email, setEmail] = useState(isDev ? 'admin@quizarena.local' : '');
  const [password, setPassword] = useState(isDev ? 'quizarena123' : '');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const user = await login(email, password);
      const next = searchParams.get('next');
      if (next && next.startsWith('/')) {
        router.replace(next);
      } else if (user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) {
        router.replace('/admin');
      } else {
        router.replace('/referee');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError(
          locale === 'th'
            ? 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ QUIZ ARENA ได้ กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
            : 'Unable to connect to QUIZ ARENA server. Please wait a moment and try again.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-xs font-bold text-white">
            QA
          </span>
          <span className="text-sm font-bold tracking-tight">QUIZ ARENA</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <LanguageSwitcher compact />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <SurfaceCard level="surface" padding="lg" className="space-y-5">
            <div className="space-y-1.5">
              <StatusBadge tone="primary" icon="dot">
                {locale === 'th' ? 'เข้าสู่ระบบผู้ดูแล / กรรมการ' : 'Staff Sign In'}
              </StatusBadge>
              <h1 className="text-xl font-bold">
                {locale === 'th' ? 'เข้าสู่ระบบ QUIZ ARENA' : 'Sign in to QUIZ ARENA'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {locale === 'th'
                  ? 'สำหรับ Super Admin, Admin และ Referee ที่ได้รับมอบหมายเท่านั้น'
                  : 'Authorized Super Admin, Admin, and Referee accounts only.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@school.ac.th"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="qa-control qa-focus w-full min-h-11 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="qa-control qa-focus w-full min-h-11 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={isSubmitting}
                leftIcon={<LogIn className="h-4 w-4" />}
              >
                {locale === 'th' ? 'เข้าสู่ระบบ' : 'Sign In'}
              </Button>
            </form>
          </SurfaceCard>

          {isDev && (
            <SurfaceCard level="surface" padding="sm" className="space-y-2 text-xs">
              <div className="font-semibold text-[var(--text-secondary)]">
                {locale === 'th' ? 'บัญชีทดสอบเริ่มต้น (Local Dev — รหัสผ่าน: quizarena123)' : 'Seeded Dev Accounts (Password: quizarena123)'}
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {[
                  { label: 'Super Admin', email: 'superadmin@quizarena.local' },
                  { label: 'Admin', email: 'admin@quizarena.local' },
                  { label: 'Referee (403 Test)', email: 'referee@quizarena.local' },
                ].map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('quizarena123');
                    }}
                    className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-left hover:border-[var(--accent-primary)] cursor-pointer"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">{acc.label}</div>
                    <div className="truncate text-[10px] text-[var(--text-secondary)]">{acc.email}</div>
                  </button>
                ))}
              </div>
            </SurfaceCard>
          )}
        </div>
      </main>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormInner />
    </Suspense>
  );
}
