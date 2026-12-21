'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  AlertTriangle,
  Radio,
  ExternalLink,
  Plus,
  Trash2,
  KeyRound,
  Printer,
  Smartphone,
  Shield,
} from 'lucide-react';
import type { MobileOptionDisplayMode } from '@quiz-arena/shared';
import {
  Button,
  MathContentRenderer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch, ApiError } from '@/lib/api';

interface CompDetail {
  id: string;
  title: string;
  code: string;
  joinMode: 'OPEN' | 'PRE_REGISTERED';
  status: string;
  event: { id: string; title: string } | null;
  readiness: {
    isReady: boolean;
    issues: string[];
    totalRounds: number;
    totalQuestions: number;
    totalTeams: number;
    totalReferees: number;
  };
  rounds: Array<{
    id: string;
    orderIndex: number;
    title: string;
    format: 'SIMULTANEOUS_QUIZ' | 'BUZZER_BATTLE';
    mobileOptionDisplayMode: MobileOptionDisplayMode;
    defaultTimeLimitSec: number;
    defaultCorrectPoints: number;
    defaultWrongPoints: number;
    questions: Array<{
      id: string;
      orderIndex: number;
      selectionMode: string;
      snapshotPrompt: string;
      snapshotCorrectKey: string | null;
      snapshotReferenceAnswer: string | null;
      timeLimitSecOverride: number | null;
      correctPointsOverride: number | null;
    }>;
  }>;
  teams: Array<{
    id: string;
    teamCode: string;
    teamName: string;
    institution: string;
    joinPin: string;
    isLocked: boolean;
  }>;
  referees: Array<{
    id: string;
    userId: string;
    fullName: string;
    email: string;
    canAdjustScore: boolean;
    canUnlockTeam: boolean;
  }>;
}

interface AvailableReferee {
  id: string;
  fullName: string;
  email: string;
}

export default function CompetitionDetailPage() {
  const params = useParams<{ competitionId: string }>();
  const [comp, setComp] = useState<CompDetail | null>(null);
  const [availableRefs, setAvailableRefs] = useState<AvailableReferee[]>([]);
  const [tab, setTab] = useState<'rounds' | 'teams' | 'referees'>('rounds');
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [openQrUrl, setOpenQrUrl] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  // Team Form
  const [teamCode, setTeamCode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [institution, setInstitution] = useState('');

  // Referee Form
  const [selectedRefId, setSelectedRefId] = useState('');
  const [canAdjustScore, setCanAdjustScore] = useState(false);

  const load = useCallback(async () => {
    if (!params.competitionId) return;
    const [cRes, rRes] = await Promise.all([
      apiFetch<{ competition: CompDetail }>(`/api/competitions/${params.competitionId}`),
      apiFetch<{ referees: AvailableReferee[] }>('/api/referees/available'),
    ]);
    setComp(cRes.competition);
    setAvailableRefs(rRes.referees);
    if (!selectedRefId && rRes.referees[0]) {
      setSelectedRefId(rRes.referees[0].id);
    }

    // Generate crisp offline SVG/PNG QR codes for open join & every registered team
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const roomJoinUrl = `${origin}/play?code=${cRes.competition.code}`;
    setOpenQrUrl(await QRCode.toDataURL(roomJoinUrl, { width: 180, margin: 1 }));

    const nextQr: Record<string, string> = {};
    for (const tm of cRes.competition.teams) {
      const joinUrl = `${origin}/play?code=${cRes.competition.code}&team=${tm.teamCode}`;
      nextQr[tm.id] = await QRCode.toDataURL(joinUrl, { width: 160, margin: 1 });
    }
    setQrMap(nextQr);
  }, [params.competitionId, selectedRefId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpdateMobileMode = async (
    roundId: string,
    mode: MobileOptionDisplayMode,
  ) => {
    if (!comp) return;
    const res = await apiFetch<{ appliesFromNextQuestion: boolean }>(
      `/api/competitions/${comp.id}/rounds/${roundId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ mobileOptionDisplayMode: mode }),
      },
    );
    setNotice(
      res.appliesFromNextQuestion
        ? `Updated to ${mode} — active question is insulated; takes effect on the next question.`
        : `Updated Round 1 Mobile Option Display to ${mode}.`,
    );
    await load();
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp) return;
    try {
      await apiFetch(`/api/competitions/${comp.id}/teams`, {
        method: 'POST',
        body: JSON.stringify({ teamCode, teamName, institution }),
      });
      setTeamCode('');
      setTeamName('');
      setInstitution('');
      await load();
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Failed to register team');
    }
  };

  const handleResetPin = async (teamId: string) => {
    if (!comp) return;
    await apiFetch(`/api/competitions/${comp.id}/teams/${teamId}/reset-pin`, {
      method: 'POST',
    });
    await load();
  };

  const handleDeleteTeam = async (teamId: string) => {
    if (!comp) return;
    await apiFetch(`/api/competitions/${comp.id}/teams/${teamId}`, {
      method: 'DELETE',
    });
    await load();
  };

  const handleAssignRef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp || !selectedRefId) return;
    await apiFetch(`/api/competitions/${comp.id}/referees`, {
      method: 'POST',
      body: JSON.stringify({
        userId: selectedRefId,
        canAdjustScore,
        canUnlockTeam: true,
      }),
    });
    await load();
  };

  const handleRemoveRef = async (userId: string) => {
    if (!comp) return;
    await apiFetch(`/api/competitions/${comp.id}/referees/${userId}`, {
      method: 'DELETE',
    });
    await load();
  };

  const handleToggleReady = async () => {
    if (!comp) return;
    const next = comp.status === 'READY' ? 'DRAFT' : 'READY';
    await apiFetch(`/api/competitions/${comp.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await load();
  };

  const handleUpdateJoinMode = async (mode: 'OPEN' | 'PRE_REGISTERED') => {
    if (!comp || comp.joinMode === mode) return;
    await apiFetch(`/api/competitions/${comp.id}/join-mode`, {
      method: 'PATCH',
      body: JSON.stringify({ joinMode: mode }),
    });
    setNotice(
      mode === 'OPEN'
        ? 'Switched to Open Self-Join — players can enter their own name without a PIN.'
        : 'Switched to Pre-Registered mode — players must select a team and enter a 4-digit PIN.',
    );
    await load();
  };

  return (
    <AdminShell
      title={comp?.title ?? 'Competition Detail'}
      actions={
        comp && (
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/admin/competitions/${comp.id}/results`}>
              <Button variant="secondary" size="sm">
                Results &amp; CSV
              </Button>
            </Link>
            <Link href={`/referee/${comp.id}/live`}>
              <Button variant="primary" size="sm" leftIcon={<Radio className="h-4 w-4" />}>
                Referee Console
              </Button>
            </Link>
            <Link href={`/host/${comp.id}`}>
              <Button variant="secondary" size="sm" leftIcon={<ExternalLink className="h-4 w-4" />}>
                Host Display
              </Button>
            </Link>
          </div>
        )
      }
    >
      {comp && (
        <div className="space-y-6">
          {notice && (
            <div className="flex items-center justify-between rounded-[10px] border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-4 py-2.5 text-xs text-[var(--accent-primary-text)]">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
                ×
              </button>
            </div>
          )}

          {/* Header & Readiness Checklist */}
          <SurfaceCard level="surface" padding="md">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="qa-tabular rounded bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-bold text-[var(--accent-primary-text)]">
                    JOIN CODE: {comp.code}
                  </span>
                  <StatusBadge tone={comp.joinMode === 'OPEN' ? 'primary' : 'neutral'}>
                    {comp.joinMode === 'OPEN' ? 'OPEN SELF-JOIN' : 'PRE-REGISTERED + PIN'}
                  </StatusBadge>
                  <StatusBadge tone={comp.status === 'READY' ? 'success' : 'warning'}>
                    {comp.status}
                  </StatusBadge>
                  {comp.readiness.isReady ? (
                    <StatusBadge tone="success" icon="success">
                      Stage Ready
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone="warning" icon="warning">
                      Missing: {comp.readiness.issues.join(', ')}
                    </StatusBadge>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Event: {comp.event?.title ?? '—'} • {comp.readiness.totalRounds} Rounds •{' '}
                  {comp.readiness.totalQuestions} Immutable Snapshots • {comp.readiness.totalTeams}{' '}
                  Teams • {comp.readiness.totalReferees} Referees
                </p>
              </div>
              <Button
                variant={comp.status === 'READY' ? 'secondary' : 'success'}
                size="sm"
                onClick={handleToggleReady}
              >
                {comp.status === 'READY' ? 'Revert to DRAFT' : 'Mark as READY'}
              </Button>
            </div>
          </SurfaceCard>

          {/* Tabs */}
          <div className="flex gap-2 border-b border-[var(--border-subtle)] pb-2">
            {(
              [
                ['rounds', `Rounds & Snapshots (${comp.rounds.length})`],
                ['teams', `Teams & QR Codes (${comp.teams.length})`],
                ['referees', `Referees (${comp.referees.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={[
                  'rounded-[8px] px-4 py-2 text-sm font-semibold cursor-pointer',
                  tab === k
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>

          {/* TAB 1: ROUNDS & IMMUTABLE SNAPSHOTS */}
          {tab === 'rounds' && (
            <div className="space-y-4">
              {comp.rounds.map((r) => (
                <SurfaceCard key={r.id} level="surface" padding="md" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold">{r.title}</h3>
                        <StatusBadge tone={r.format === 'BUZZER_BATTLE' ? 'purple' : 'primary'}>
                          {r.format}
                        </StatusBadge>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Timer: {r.defaultTimeLimitSec}s • Correct: +{r.defaultCorrectPoints} • Wrong:{' '}
                        {r.defaultWrongPoints}
                      </p>
                    </div>

                    {r.format === 'SIMULTANEOUS_QUIZ' && (
                      <div className="flex items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs">
                        <Smartphone className="h-4 w-4 text-[var(--accent-primary)]" />
                        <span className="text-[var(--text-secondary)]">Mobile Options:</span>
                        {(['LETTER_ONLY', 'LETTER_AND_TEXT'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleUpdateMobileMode(r.id, m)}
                            className={[
                              'rounded px-2 py-1 font-semibold cursor-pointer',
                              r.mobileOptionDisplayMode === m
                                ? 'bg-[var(--accent-primary)] text-white'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
                            ].join(' ')}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">
                      Immutable Question Snapshots ({r.questions.length}) — Protected from Question Bank edits
                    </div>
                    {r.questions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="mr-2 font-bold text-[var(--accent-primary-text)]">
                            Q{idx + 1}
                          </span>
                          <MathContentRenderer content={q.snapshotPrompt} />
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <StatusBadge tone="neutral">{q.selectionMode}</StatusBadge>
                          <StatusBadge tone="success">
                            Key:{' '}
                            <MathContentRenderer
                              content={
                                q.snapshotCorrectKey ??
                                q.snapshotReferenceAnswer ??
                                '—'
                              }
                            />
                          </StatusBadge>
                        </div>
                      </div>
                    ))}
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}

          {/* TAB 2: TEAMS & PRINTABLE QR CODES */}
          {tab === 'teams' && (
            <div className="space-y-4">
              {/* Join Mode Selector + Open Room QR */}
              <SurfaceCard level="surface" padding="md" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">Player Join Mode / รูปแบบการเข้าห้อง</div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {comp.joinMode === 'OPEN'
                        ? 'โอเพ่น: ผู้เล่นสแกน QR หรือกรอกรหัสห้อง แล้วตั้งชื่อทีม/ชื่อตัวเองได้เลย (ไม่ต้องใช้ PIN)'
                        : 'ลงทะเบียนล่วงหน้า: ผู้เล่นต้องเลือกทีมจากรายการและกรอกรหัส PIN 4 หลัก'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => handleUpdateJoinMode('OPEN')}
                      className={[
                        'rounded px-3 py-1.5 font-semibold cursor-pointer',
                        comp.joinMode === 'OPEN'
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
                      ].join(' ')}
                    >
                      Open (ตั้งชื่อเอง)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateJoinMode('PRE_REGISTERED')}
                      className={[
                        'rounded px-3 py-1.5 font-semibold cursor-pointer',
                        comp.joinMode === 'PRE_REGISTERED'
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
                      ].join(' ')}
                    >
                      Pre-Registered + PIN
                    </button>
                  </div>
                </div>

                {comp.joinMode === 'OPEN' && openQrUrl && (
                  <div className="flex flex-wrap items-center gap-4 rounded-[10px] border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] p-3.5">
                    <img
                      src={openQrUrl}
                      alt={`Open Join QR for ${comp.code}`}
                      className="h-28 w-28 shrink-0 rounded-[8px] bg-white p-1.5"
                    />
                    <div className="space-y-1 text-xs">
                      <StatusBadge tone="primary">Open Room QR Code</StatusBadge>
                      <div className="text-sm font-bold text-[var(--text-primary)]">
                        รหัสห้อง: <span className="qa-tabular">{comp.code}</span>
                      </div>
                      <p className="text-[var(--text-secondary)]">
                        แชร์ QR Code หรือรหัสห้องนี้ให้ผู้เข้าแข่งขัน สแกนแล้วตั้งชื่อเข้าร่วมได้ทันที
                      </p>
                    </div>
                  </div>
                )}
              </SurfaceCard>

              <SurfaceCard level="surface" padding="md">
                <form onSubmit={handleAddTeam} className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">Code *</label>
                    <input
                      required
                      value={teamCode}
                      onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
                      placeholder="T01"
                      className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm uppercase"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-4">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">Team Name *</label>
                    <input
                      required
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Alpha Science A"
                      className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-4">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">Institution</label>
                    <input
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="School / University"
                      className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" variant="primary" fullWidth leftIcon={<Plus className="h-4 w-4" />}>
                      Add Team
                    </Button>
                  </div>
                </form>
              </SurfaceCard>

              {comp.teams.length > 0 && (
                <div className="flex justify-end">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Printer className="h-4 w-4" />}
                    onClick={() => window.print()}
                  >
                    Print Table QR Cards
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {comp.teams.map((tm) => (
                  <SurfaceCard key={tm.id} level="surface" padding="md" className="flex items-center gap-4">
                    {qrMap[tm.id] && (
                      <img
                        src={qrMap[tm.id]}
                        alt={`QR Code for ${tm.teamName}`}
                        className="h-24 w-24 shrink-0 rounded-[8px] bg-white p-1"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge tone="primary">{tm.teamCode}</StatusBadge>
                        <button
                          type="button"
                          onClick={() => handleDeleteTeam(tm.id)}
                          className="p-1 text-[var(--text-secondary)] hover:text-[var(--status-danger)] cursor-pointer"
                          aria-label="Delete team"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="truncate font-bold text-sm">{tm.teamName}</div>
                      <div className="truncate text-xs text-[var(--text-secondary)]">
                        {tm.institution || '—'}
                      </div>
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="qa-tabular font-semibold text-[var(--status-warning-text)]">
                          PIN: {tm.joinPin}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleResetPin(tm.id)}
                          className="inline-flex items-center gap-1 text-[var(--accent-primary-text)] hover:underline cursor-pointer"
                        >
                          <KeyRound className="h-3 w-3" /> Reset
                        </button>
                      </div>
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: REFEREE ASSIGNMENT */}
          {tab === 'referees' && (
            <div className="space-y-4">
              <SurfaceCard level="surface" padding="md">
                <form onSubmit={handleAssignRef} className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[220px] space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">
                      Assign Referee
                    </label>
                    <select
                      value={selectedRefId}
                      onChange={(e) => setSelectedRefId(e.target.value)}
                      className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                    >
                      {availableRefs.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.fullName} ({r.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex min-h-10 items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={canAdjustScore}
                      onChange={(e) => setCanAdjustScore(e.target.checked)}
                      className="accent-[var(--accent-primary)]"
                    />
                    <span>Allow Manual Score Adjustment</span>
                  </label>
                  <Button type="submit" variant="primary" leftIcon={<Shield className="h-4 w-4" />}>
                    Assign
                  </Button>
                </form>
              </SurfaceCard>

              <SurfaceCard level="surface" padding="md" className="divide-y divide-[var(--border-subtle)]">
                {comp.referees.length === 0 ? (
                  <div className="py-4 text-center text-sm text-[var(--text-secondary)] flex items-center justify-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" />
                    No referees assigned yet.
                  </div>
                ) : (
                  comp.referees.map((ref) => (
                    <div
                      key={ref.userId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <div className="font-semibold text-sm">{ref.fullName}</div>
                        <div className="text-xs text-[var(--text-secondary)]">{ref.email}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge tone={ref.canAdjustScore ? 'success' : 'neutral'}>
                          {ref.canAdjustScore ? 'Can Adjust Score' : 'Live Control Only'}
                        </StatusBadge>
                        <StatusBadge tone="primary" icon="success">
                          Can Unlock Team
                        </StatusBadge>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRemoveRef(ref.userId)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </SurfaceCard>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}
