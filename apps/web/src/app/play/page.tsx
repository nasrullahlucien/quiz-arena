'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ShieldCheck, AlertTriangle, Users } from 'lucide-react';
import { Button, StatusBadge, SurfaceCard } from '@quiz-arena/ui';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { apiFetch, ApiError } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface LookupResponse {
  competition: {
    id: string;
    title: string;
    code: string;
    status: string;
    eventTitle: string;
  };
  teams: Array<{
    id: string;
    teamCode: string;
    teamName: string;
    institution: string;
  }>;
}

function PlayerJoinInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useI18n();

  const [code, setCode] = useState((searchParams.get('code') ?? '').toUpperCase());
  const [lookup, setLookup] = useState<LookupResponse | null>(null);
  const [selectedTeamCode, setSelectedTeamCode] = useState(
    (searchParams.get('team') ?? '').toUpperCase(),
  );
  const [pin, setPin] = useState('');
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = useCallback(
    async (targetCode: string) => {
      const cleaned = targetCode.trim().toUpperCase();
      if (cleaned.length < 4) return;
      setError(null);
      setLoadingLookup(true);
      try {
        const res = await apiFetch<LookupResponse>(
          `/api/play/lookup?code=${encodeURIComponent(cleaned)}`,
        );
        setLookup(res);
        if (!selectedTeamCode && res.teams[0]) {
          setSelectedTeamCode(res.teams[0].teamCode);
        }
      } catch (err) {
        setLookup(null);
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to find competition code',
        );
      } finally {
        setLoadingLookup(false);
      }
    },
    [selectedTeamCode],
  );

  useEffect(() => {
    const initialCode = searchParams.get('code');
    if (initialCode) {
      void handleLookup(initialCode);
    }
  }, [searchParams, handleLookup]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookup || !selectedTeamCode) return;
    setError(null);
    setJoining(true);
    try {
      const existingToken =
        window.localStorage.getItem(`qa_team_session:${lookup.competition.id}`) ??
        undefined;

      const res = await apiFetch<{
        sessionToken: string;
        competitionId: string;
      }>('/api/play/join', {
        method: 'POST',
        body: JSON.stringify({
          competitionCode: lookup.competition.code,
          teamCode: selectedTeamCode,
          joinPin: pin.trim(),
          existingSessionToken: existingToken,
        }),
      });

      window.localStorage.setItem(
        `qa_team_session:${res.competitionId}`,
        res.sessionToken,
      );
      router.push(`/play/${res.competitionId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to join team');
    } finally {
      setJoining(false);
    }
  };

  const selectedTeam = lookup?.teams.find((t) => t.teamCode === selectedTeamCode);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent-primary)] text-xs font-bold text-white">
            QA
          </span>
          <span className="text-sm font-bold">QUIZ ARENA</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <LanguageSwitcher compact />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center p-4 space-y-4">
        {/* Official Event Banner */}
        <div className="flex items-center gap-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/bis-talents-17-poster.jpg"
            alt="BIS TALENTS ครั้งที่ 17"
            className="h-16 w-13 shrink-0 rounded-[8px] border border-[var(--border-subtle)] object-cover"
          />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary-text)]">
              BIS TALENTS ครั้งที่ 17 (2026)
            </div>
            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
              โรงเรียนอิสลามบาเจาะวิทยา (BIS)
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              23–24 ธันวาคม 2026 • หนึ่งเวที หลากหลายศักยภาพ
            </div>
          </div>
        </div>

        {!lookup ? (
          /* P1: Join Competition */
          <SurfaceCard level="surface" padding="lg" className="space-y-5">
            <div className="space-y-1.5 text-center">
              <StatusBadge tone="primary" icon="dot">
                {locale === 'th' ? 'ผู้เข้าแข่งขัน (1 เครื่อง / 1 ทีม)' : 'Player Remote (1 Device / Team)'}
              </StatusBadge>
              <h1 className="text-xl font-bold">
                {locale === 'th' ? 'เข้าร่วมการแข่งขัน' : 'Join Competition'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {locale === 'th'
                  ? 'กรอกรหัสการแข่งขัน 6 หลัก หรือสแกน QR Code จากโต๊ะแข่งขัน'
                  : 'Enter the 6-character Competition Code or scan your table QR code.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleLookup(code);
              }}
              className="space-y-4"
            >
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. ABC123"
                maxLength={12}
                className="qa-tabular qa-control qa-focus w-full min-h-14 rounded-[12px] border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-center text-2xl font-bold tracking-[0.2em] uppercase"
              />
              <Button
                type="submit"
                variant="primary"
                size="xl"
                fullWidth
                isLoading={loadingLookup}
                rightIcon={<ArrowRight className="h-5 w-5" />}
              >
                {locale === 'th' ? 'ค้นหาการแข่งขัน' : 'Find Competition'}
              </Button>
            </form>
          </SurfaceCard>
        ) : (
          /* P2: Team Verification */
          <SurfaceCard level="surface" padding="lg" className="space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <StatusBadge tone="success">{lookup.competition.code}</StatusBadge>
                <button
                  type="button"
                  onClick={() => {
                    setLookup(null);
                    setError(null);
                  }}
                  className="text-xs text-[var(--accent-primary-text)] hover:underline cursor-pointer"
                >
                  {locale === 'th' ? 'เปลี่ยนรหัส' : 'Change Code'}
                </button>
              </div>
              <h1 className="text-lg font-bold">{lookup.competition.title}</h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {lookup.competition.eventTitle}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleJoin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <Users className="h-3.5 w-3.5" />
                  {locale === 'th' ? 'เลือกทีมของคุณ' : 'Select Your Team'}
                </label>
                <select
                  required
                  value={selectedTeamCode}
                  onChange={(e) => setSelectedTeamCode(e.target.value)}
                  className="qa-control w-full min-h-12 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm font-medium"
                >
                  {lookup.teams.map((tm) => (
                    <option key={tm.id} value={tm.teamCode}>
                      [{tm.teamCode}] {tm.teamName} {tm.institution ? `— ${tm.institution}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {selectedTeam && (
                <div className="rounded-[10px] border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] p-3 text-xs">
                  <div className="font-bold text-[var(--text-primary)]">
                    {selectedTeam.teamName} ({selectedTeam.teamCode})
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {selectedTeam.institution || 'Registered Team'}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  {locale === 'th' ? 'รหัส PIN ประจำทีม (4 หลัก)' : 'Team Join PIN (4 digits)'}
                </label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  maxLength={12}
                  className="qa-tabular qa-control qa-focus w-full min-h-12 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 text-center text-xl font-bold tracking-[0.3em]"
                />
              </div>

              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[11px] leading-relaxed text-[var(--text-secondary)] flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-[var(--status-success)] shrink-0" />
                <span>
                  {locale === 'th'
                    ? 'กติกาหน้าจอ: กรุณาอยู่ในหน้านี้ระหว่างแข่งขัน การสลับแท็บครั้งที่ 1 จะแจ้งเตือน และครั้งที่ 2 จะล็อกทีมชั่วคราว (การหลุดอินเทอร์เน็ตตามปกติไม่ถูกนับเป็น Strike)'
                    : 'Fair-Play Notice: Stay on this page during live rounds. Leaving the tab triggers a warning on strike 1 and temporary lock on strike 2 (normal disconnects never count as strikes).'}
                </span>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="xl"
                fullWidth
                isLoading={joining}
                disabled={!selectedTeamCode || pin.length < 4}
              >
                {locale === 'th' ? 'ยืนยันเข้าร่วมในนามทีมนี้' : 'Verify & Enter Arena'}
              </Button>
            </form>
          </SurfaceCard>
        )}
      </main>
    </div>
  );
}

export default function PlayerJoinPage() {
  return (
    <Suspense fallback={null}>
      <PlayerJoinInner />
    </Suspense>
  );
}
