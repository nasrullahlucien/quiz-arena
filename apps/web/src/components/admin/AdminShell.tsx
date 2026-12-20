'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Calendar,
  Trophy,
  BookOpen,
  Layers,
  Users,
  ScrollText,
  Settings,
  LogOut,
  Menu,
  ShieldAlert,
  BarChart3,
} from 'lucide-react';
import { Button, DrawerDialog, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

interface AdminShellProps {
  title: string;
  requireSuperAdmin?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AdminShell({
  title,
  requireSuperAdmin = false,
  actions,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAdmin, isSuperAdmin, logout } = useAuth();
  const { t, locale } = useI18n();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, user, router, pathname]);

  const navItems = [
    { href: '/admin', label: t.adminNav.dashboard, icon: LayoutDashboard, exact: true },
    { href: '/admin/events', label: t.adminNav.events, icon: Calendar },
    { href: '/admin/competitions', label: t.adminNav.competitions, icon: Trophy },
    { href: '/admin/questions', label: t.adminNav.questions, icon: BookOpen },
    { href: '/admin/question-sets', label: t.adminNav.sets, icon: Layers },
    { href: '/admin/reports/scores', label: locale === 'th' ? 'รายงานผลคะแนน' : 'Score Reports', icon: BarChart3 },
    ...(isSuperAdmin
      ? [{ href: '/admin/users', label: locale === 'th' ? 'ผู้ใช้งานและสิทธิ์' : 'Users & Roles', icon: Users }]
      : []),
    { href: '/admin/audit-logs', label: t.adminNav.audit, icon: ScrollText },
    { href: '/admin/settings', label: t.adminNav.settings, icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    router.replace('/admin/login');
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
        <span className="text-sm">
          {locale === 'th' ? 'กำลังตรวจสอบสิทธิ์...' : 'Verifying session...'}
        </span>
      </div>
    );
  }

  if (!user) return null;

  const forbidden = requireSuperAdmin ? !isSuperAdmin : !isAdmin;

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Admin Navigation" className="flex-1 space-y-1 p-3">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={[
              'flex items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors',
              active
                ? 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)] border border-[var(--accent-primary-border)]'
                : 'text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop 240px Sidebar */}
      <aside className="hidden w-[240px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border-subtle)] px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-xs font-bold text-white">
              QA
            </span>
            <span className="text-sm font-bold tracking-tight">QUIZ ARENA</span>
          </Link>
        </div>
        {renderNavLinks()}
        <div className="border-t border-[var(--border-subtle)] p-3 space-y-2">
          <div className="px-2">
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              {user.fullName}
            </div>
            <div className="truncate text-[11px] text-[var(--text-secondary)]">
              {user.email}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            fullWidth
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={handleLogout}
          >
            {locale === 'th' ? 'ออกจากระบบ' : 'Sign Out'}
          </Button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="qa-focus inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate text-lg font-semibold">{title}</h1>
            <StatusBadge tone={isSuperAdmin ? 'purple' : 'primary'} icon="dot">
              {user.roles.join(' / ')}
            </StatusBadge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <ThemeToggle compact />
            <LanguageSwitcher compact />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {forbidden ? (
            <SurfaceCard level="surface" padding="lg" className="mx-auto max-w-lg text-center space-y-4">
              <ShieldAlert
                className="mx-auto h-12 w-12 text-[var(--status-danger)]"
                aria-hidden="true"
              />
              <h2 className="text-lg font-bold">
                {locale === 'th' ? '403 — ไม่มีสิทธิ์เข้าถึงหน้านี้' : '403 — Access Forbidden'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {requireSuperAdmin
                  ? locale === 'th'
                    ? 'หน้านี้สงวนสิทธิ์เฉพาะ Super Admin เท่านั้น'
                    : 'This section is restricted to Super Admin accounts.'
                  : locale === 'th'
                    ? 'บัญชี Referee ไม่สามารถเข้าถึงหน้าจัดการระบบของ Admin ได้ กรุณาใช้หน้า Referee Console แทน'
                    : 'Referee-only accounts cannot access Admin CRUD pages. Please use the Referee Console instead.'}
              </p>
              <div className="flex justify-center gap-2.5">
                <Link href="/referee/demo/live">
                  <Button variant="primary">
                    {locale === 'th' ? 'ไปที่ Referee Console' : 'Go to Referee Console'}
                  </Button>
                </Link>
                <Button variant="secondary" onClick={handleLogout}>
                  {locale === 'th' ? 'สลับบัญชี' : 'Switch Account'}
                </Button>
              </div>
            </SurfaceCard>
          ) : (
            children
          )}
        </main>
      </div>

      <DrawerDialog
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title="QUIZ ARENA Admin"
        side="left"
      >
        <div className="flex h-full flex-col justify-between">
          {renderNavLinks(() => setMobileNavOpen(false))}
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <Button
              variant="secondary"
              fullWidth
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={handleLogout}
            >
              {locale === 'th' ? 'ออกจากระบบ' : 'Sign Out'}
            </Button>
          </div>
        </div>
      </DrawerDialog>
    </div>
  );
}
