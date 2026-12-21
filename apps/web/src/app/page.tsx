'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Trophy,
  Users,
  ShieldCheck,
  Monitor,
  ArrowRight,
  Hash,
  Lock,
  Menu,
  AlertTriangle,
  Star,
  ExternalLink,
} from 'lucide-react';
import { Button, DrawerDialog } from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

interface CompetitionLookupResponse {
  competition: {
    id: string;
    title: string;
    code: string;
    status: 'DRAFT' | 'READY' | 'LIVE' | 'PAUSED' | 'FINISHED';
    eventTitle: string;
  };
}

function extractHostCompetitionId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const hostPathMatch = trimmed.match(/\/host\/([a-zA-Z0-9_-]+)/);
  if (hostPathMatch?.[1]) return hostPathMatch[1];
  if (/^[a-zA-Z0-9_-]{6,64}$/.test(trimmed)) return trimmed;
  return null;
}

export default function HomePage() {
  const router = useRouter();
  const { locale } = useI18n();
  const { user, isAdmin } = useAuth();

  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [displayDialogOpen, setDisplayDialogOpen] = useState(false);
  const [displayLinkInput, setDisplayLinkInput] = useState('');
  const [displayError, setDisplayError] = useState<string | null>(null);

  const staffDestination = user
    ? isAdmin
      ? '/admin'
      : '/referee'
    : '/admin/login';

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    setJoinError(null);

    if (cleaned.length < 4) {
      setJoinError(
        locale === 'th'
          ? 'กรุณากรอกรหัสการแข่งขันอย่างน้อย 4 ตัวอักษร'
          : 'Please enter a competition code (at least 4 characters).',
      );
      return;
    }

    setJoining(true);
    try {
      const res = await apiFetch<CompetitionLookupResponse>(
        `/api/play/lookup?code=${encodeURIComponent(cleaned)}`,
      );

      if (res.competition.status === 'FINISHED') {
        setJoinError(
          locale === 'th'
            ? `การแข่งขัน "${res.competition.title}" จบลงแล้ว ไม่สามารถเข้าร่วมได้`
            : `Competition "${res.competition.title}" has already finished.`,
        );
        return;
      }

      if (res.competition.status === 'DRAFT') {
        setJoinError(
          locale === 'th'
            ? `การแข่งขัน "${res.competition.title}" ยังไม่เปิดรับผู้เข้าแข่งขัน กรุณารอกรรมการเปิดห้อง`
            : `Competition "${res.competition.title}" is not open for participants yet.`,
        );
        return;
      }

      router.push(`/play?code=${encodeURIComponent(res.competition.code)}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 404) {
          setJoinError(
            locale === 'th'
              ? `ไม่พบรหัสการแข่งขัน "${cleaned}" กรุณาตรวจสอบรหัสจากกรรมการอีกครั้ง`
              : `Competition code "${cleaned}" was not found. Please verify with your referee.`,
          );
        } else {
          setJoinError(err.message);
        }
      } else {
        setJoinError(
          locale === 'th'
            ? 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
            : 'Unable to reach QUIZ ARENA server. Please try again in a moment.',
        );
      }
    } finally {
      setJoining(false);
    }
  };

  const handleOpenDisplayLink = (e: React.FormEvent) => {
    e.preventDefault();
    setDisplayError(null);
    const compId = extractHostCompetitionId(displayLinkInput);
    if (!compId) {
      setDisplayError(
        locale === 'th'
          ? 'รูปแบบ Display Link ไม่ถูกต้อง กรุณาวางลิงก์ /host/... ที่ได้รับจากผู้จัดงาน'
          : 'Invalid Display Link format. Please paste an authorized /host/... link.',
      );
      return;
    }
    setDisplayDialogOpen(false);
    router.push(`/host/${encodeURIComponent(compId)}`);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-x-hidden">
      {/* Minimal Portal Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-primary)] text-white shadow-sm">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="leading-none">
              <div className="text-sm font-extrabold tracking-wide text-[var(--text-primary)]">
                QUIZ
              </div>
              <div className="text-sm font-extrabold tracking-wide text-[var(--accent-primary)]">
                ARENA
              </div>
            </div>
          </Link>

          {/* Desktop Minimal Actions */}
          <nav aria-label="Portal Navigation" className="hidden items-center gap-2.5 sm:flex">
            <ThemeToggle compact />
            <LanguageSwitcher compact />
            <Link
              href={staffDestination}
              className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>
                {user
                  ? isAdmin
                    ? locale === 'th'
                      ? 'ไปที่แดชบอร์ด'
                      : 'Open Dashboard'
                    : locale === 'th'
                      ? 'ห้องควบคุมกรรมการ'
                      : 'Referee Console'
                  : locale === 'th'
                    ? 'Staff Login'
                    : 'Staff Login'}
              </span>
            </Link>
          </nav>

          {/* Mobile Menu Trigger */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Competition Portal */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="space-y-6 sm:space-y-8">
          {/* HERO SECTION — "THE ARENA IS YOURS." */}
          <section className="relative overflow-hidden rounded-[22px] border border-[var(--border-subtle)] bg-[#0B1120] text-[#F8FAFC] shadow-[var(--shadow-floating)]">
            {/* Subtle Studio Trophy Visual (Seamless #0B1120 blend) */}
            <div className="pointer-events-none absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/arena-hero-trophy.jpg"
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover object-[72%_center] opacity-85 sm:object-right"
              />
              {/* Clean directional scrim so typography stays crisp on all viewports */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B1120] via-[#0B1120]/85 to-[#0B1120]/20" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-transparent to-transparent sm:hidden" />
            </div>

            <div className="relative z-10 grid grid-cols-1 items-center gap-6 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-12 lg:py-16">
              <div className="space-y-5 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#111C30]/85 px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-[#E2E8F0]">
                  <Star className="h-3.5 w-3.5 fill-[#F5B942] text-[#F5B942]" aria-hidden="true" />
                  <span>BIS TALENTS 17 • QUIZ COMPETITION</span>
                </div>

                <h1
                  className="font-black italic uppercase tracking-tight leading-[0.98]"
                  style={{ fontSize: 'clamp(2.35rem, 1.4rem + 3.4vw, 4.4rem)' }}
                >
                  <span className="block text-white">THE ARENA</span>
                  <span className="block text-[#3985E8]">IS YOURS.</span>
                </h1>

                <p className="max-w-lg text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                  {locale === 'th'
                    ? 'พื้นที่แห่งการแข่งขัน ประลองความรู้ และพิสูจน์ความสามารถของคุณ — ระบบแข่งขันตอบปัญหาทางวิชาการแบบ Real-time'
                    : 'The stage to compete, test your knowledge, and prove your excellence — Real-time Academic Competition Platform.'}
                </p>
              </div>
              <div className="hidden lg:col-span-5 lg:block" aria-hidden="true" />
            </div>
          </section>

          {/* A. MAIN JOIN SECTION — PRIMARY CTA (PLAYERS) */}
          <section
            aria-labelledby="join-competition-heading"
            className="rounded-[18px] border border-[var(--accent-primary-border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-7"
          >
            <div className="flex flex-col gap-5">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="join-competition-heading"
                    className="text-lg font-bold text-[var(--text-primary)] sm:text-xl"
                  >
                    {locale === 'th' ? 'Join Competition' : 'Join Competition'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] sm:text-sm">
                    {locale === 'th'
                      ? 'กรอกรหัสการแข่งขัน เพื่อเข้าสู่สนาม (ผู้เข้าแข่งขันไม่ต้องใช้บัญชีเจ้าหน้าที่)'
                      : 'Enter your competition code to enter the arena (no staff account required).'}
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleJoinSubmit}
                className="flex flex-col gap-3 sm:flex-row sm:items-stretch"
              >
                <div className="relative flex-1">
                  <Hash
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.toUpperCase());
                      if (joinError) setJoinError(null);
                    }}
                    placeholder={
                      locale === 'th'
                        ? 'กรอกรหัสการแข่งขัน (เช่น PHY26A)'
                        : 'Enter competition code (e.g. PHY26A)'
                    }
                    aria-label={locale === 'th' ? 'รหัสการแข่งขัน' : 'Competition Code'}
                    autoComplete="off"
                    spellCheck={false}
                    className="qa-control qa-focus qa-tabular min-h-13 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-11 pr-4 text-base font-semibold uppercase tracking-widest text-[var(--text-primary)] placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-[var(--text-muted)]"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="xl"
                  isLoading={joining}
                  rightIcon={<ArrowRight className="h-5 w-5" />}
                  className="sm:min-w-[230px] rounded-[12px] tracking-wide"
                >
                  JOIN COMPETITION
                </Button>
              </form>

              {joinError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)] sm:text-sm"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-danger)]" />
                  <span>{joinError}</span>
                </div>
              )}

              <p className="text-xs text-[var(--text-muted)]">
                {locale === 'th'
                  ? 'หลังจากกรอกรหัสห้อง ระบบจะพาไปยังหน้ายืนยันชื่อทีมและรหัส PIN ประจำทีม (ใช้มือถือ 1 เครื่องต่อ 1 ทีม)'
                  : 'After validating the room code, you will verify your team and PIN before entering Player Remote (1 device per team).'}
              </p>
            </div>
          </section>

          {/* B. STAFF LOGIN (Secondary) & C. HOST / SPECTATOR DISPLAY (Tertiary) */}
          <section
            aria-label="Staff and Display Access"
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            {/* B. Staff Login — Unified Admin & Referee Entry */}
            <div className="flex flex-col justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--accent-purple)]">
              <Link
                href={staffDestination}
                className="group flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#8B7CF6]/15 text-[var(--accent-purple)]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[var(--text-primary)]">
                      {locale === 'th' ? 'Staff Login' : 'Staff Login'}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                      {locale === 'th'
                        ? 'สำหรับผู้จัดการแข่งขันและกรรมการ'
                        : 'For Competition Organizers & Referees'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {user
                        ? locale === 'th'
                          ? `เข้าสู่ระบบแล้วในชื่อ ${user.fullName} — คลิกเพื่อเข้าพื้นที่ทำงานของคุณ`
                          : `Signed in as ${user.fullName} — open your workspace.`
                        : locale === 'th'
                          ? 'เข้าสู่ระบบครั้งเดียว ระบบจะคัดแยกสิทธิ์ Admin และ Referee ให้อัตโนมัติ'
                          : 'Single unified login — permissions and assigned competitions resolve automatically.'}
                    </p>
                  </div>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors group-hover:border-[var(--accent-purple)] group-hover:text-[var(--text-primary)]">
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>

              {/* Multi-role convenience link ONLY when already authenticated with Admin + Referee access */}
              {user && isAdmin && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                  <Link
                    href="/admin"
                    className="rounded-[6px] bg-[var(--bg-elevated)] px-2.5 py-1 font-semibold text-[var(--accent-primary-text)] hover:underline"
                  >
                    Admin Dashboard
                  </Link>
                  <Link
                    href="/referee"
                    className="rounded-[6px] bg-[var(--bg-elevated)] px-2.5 py-1 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                  >
                    Referee Control Center
                  </Link>
                </div>
              )}
            </div>

            {/* C. Host / Spectator Display — Tertiary Entry */}
            <button
              type="button"
              onClick={() => {
                setDisplayError(null);
                setDisplayDialogOpen(true);
              }}
              className="group flex w-full items-center justify-between gap-4 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left transition-colors hover:border-[var(--status-success)] cursor-pointer"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--status-success-soft)] text-[var(--status-success)]">
                  <Monitor className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Host / Spectator Display
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                    {locale === 'th'
                      ? 'สำหรับจอโปรเจกเตอร์และผู้ชมในห้องแข่งขัน'
                      : 'For Stage Projector & Live Audience'}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {locale === 'th'
                      ? 'เปิดผ่าน Display Link หรือ QR Code ที่ได้รับอนุญาต (ไม่แสดงเฉลยหรือเมนูควบคุม)'
                      : 'Open via authorized Display Link or QR Code (Audience-First, zero controls).'}
                  </p>
                </div>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors group-hover:border-[var(--status-success)] group-hover:text-[var(--text-primary)]">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-10 space-y-5 pt-4">
          <div className="flex items-center gap-4">
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
            <span className="text-[11px] font-semibold tracking-[0.26em] text-[var(--text-muted)]">
              COMPETE WITH KNOWLEDGE
            </span>
            <div className="h-px flex-1 bg-[var(--border-subtle)]" />
          </div>

          <div className="flex flex-col items-center justify-between gap-3 pb-2 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-white">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-extrabold tracking-wide text-[var(--text-primary)]">
                QUIZ <span className="text-[var(--accent-primary)]">ARENA</span>
              </span>
              <span className="hidden text-[var(--border-strong)] sm:inline">|</span>
              <span className="hidden text-xs text-[var(--text-secondary)] sm:inline">
                BIS TALENTS 17 • 2026
              </span>
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              Academic Quiz Competition Platform • โรงเรียนอิสลามบาเจาะวิทยา อำเภอบันนังสตา จังหวัดยะลา
            </div>
          </div>
        </footer>
      </main>

      {/* Responsive Mobile Navigation Drawer */}
      <DrawerDialog
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="QUIZ ARENA"
        side="right"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {locale === 'th' ? 'ภาษา (Language)' : 'Language'}
            </span>
            <LanguageSwitcher />
          </div>
          <Link href={staffDestination} onClick={() => setMobileMenuOpen(false)} className="block">
            <Button variant="primary" fullWidth leftIcon={<Lock className="h-4 w-4" />}>
              {user
                ? isAdmin
                  ? 'Admin Dashboard'
                  : 'Referee Control Center'
                : 'Staff Login (Admin / Referee)'}
            </Button>
          </Link>
          <Button
            variant="secondary"
            fullWidth
            leftIcon={<Monitor className="h-4 w-4" />}
            onClick={() => {
              setMobileMenuOpen(false);
              setDisplayError(null);
              setDisplayDialogOpen(true);
            }}
          >
            Host / Spectator Display
          </Button>
        </div>
      </DrawerDialog>

      {/* Authorized Host / Spectator Display Access Dialog */}
      <DrawerDialog
        open={displayDialogOpen}
        onClose={() => setDisplayDialogOpen(false)}
        title="Host / Spectator Display"
        side="right"
      >
        <div className="space-y-4 text-xs">
          <p className="leading-relaxed text-[var(--text-secondary)]">
            {locale === 'th'
              ? 'จอโปรเจกเตอร์สำหรับผู้ชมต้องเปิดผ่าน Display Link เฉพาะการแข่งขันที่ได้รับอนุญาต เพื่อป้องกันการเข้าถึงข้อมูลการแข่งขันอื่นและไม่เปิดเผยเมนูควบคุมหรือเฉลยก่อนเวลา'
              : 'Stage Projector Display requires a competition-specific authorized Display Link to protect competition privacy and ensure zero admin controls or answer leakage.'}
          </p>

          <form onSubmit={handleOpenDisplayLink} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="display-link-input"
                className="block font-semibold text-[var(--text-secondary)]"
              >
                {locale === 'th' ? 'วาง Display Link ที่ได้รับจากผู้จัดงาน' : 'Paste Authorized Display Link'}
              </label>
              <input
                id="display-link-input"
                type="text"
                value={displayLinkInput}
                onChange={(e) => {
                  setDisplayLinkInput(e.target.value);
                  if (displayError) setDisplayError(null);
                }}
                placeholder="https://.../host/<competitionId>"
                className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            {displayError && (
              <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-2.5 text-[var(--status-danger-text)]">
                {displayError}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              rightIcon={<ExternalLink className="h-4 w-4" />}
            >
              {locale === 'th' ? 'เปิดหน้าจอโปรเจกเตอร์' : 'Open Stage Display'}
            </Button>
          </form>

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              {locale === 'th'
                ? 'หากคุณเป็นเจ้าหน้าที่หรือกรรมการ สามารถเข้าสู่ระบบเพื่อเปิดจอโปรเจกเตอร์จากรายการแข่งขันที่ได้รับมอบหมายโดยตรง:'
                : 'Are you an organizer or referee? Sign in to launch the Host Display directly from your assigned competition:'}
            </p>
            <Link href={staffDestination} onClick={() => setDisplayDialogOpen(false)} className="block">
              <Button variant="secondary" fullWidth leftIcon={<Lock className="h-4 w-4" />}>
                {user
                  ? isAdmin
                    ? 'เปิดจาก Admin Dashboard'
                    : 'เปิดจาก Referee Control'
                  : 'เข้าสู่ระบบเจ้าหน้าที่ (Staff Login)'}
              </Button>
            </Link>
          </div>
        </div>
      </DrawerDialog>
    </div>
  );
}
