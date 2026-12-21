'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Smartphone,
  Search,
  FileSpreadsheet,
  Check,
} from 'lucide-react';
import type { MobileOptionDisplayMode, RoundFormat } from '@quiz-arena/shared';
import {
  Button,
  DrawerDialog,
  MathContentRenderer,
  ServerCountdownTimer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { BulkImportQuestionsModal } from '@/components/admin/BulkImportQuestionsModal';
import { apiFetch, ApiError } from '@/lib/api';
import { SAMPLE_ROUND1_QUESTION } from '@/lib/preview-fixtures';

interface EventOption {
  id: string;
  title: string;
}

interface SubjectOption {
  id: string;
  name: string;
  code: string;
}

interface BankQuestion {
  id: string;
  subjectId: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questionType: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER';
  promptText: string;
  options: Array<{ optionKey: string; optionText: string }>;
}

interface SetOption {
  id: string;
  title: string;
  questionCount: number;
  questionIds: string[];
}

interface RoundDraft {
  id: string;
  title: string;
  format: RoundFormat;
  mobileOptionDisplayMode: MobileOptionDisplayMode;
  defaultTimeLimitSec: number;
  usePerQuestionTimer: boolean;
  defaultCorrectPoints: number;
  defaultWrongPoints: number;
  defaultUnansweredPoints: number;
  defaultBonusPoints: number;
  manualQuestionIds: string[];
  questionSetIds: string[];
  useRandom: boolean;
  randomSubjectId: string;
  randomDifficulty: string;
  randomCount: number;
  overrides: Record<
    string,
    {
      timeLimitSecOverride?: number | null;
      correctPointsOverride?: number | null;
      wrongPointsOverride?: number | null;
    }
  >;
}

const STEPS = [
  { id: 1, label: '1. Event & Info' },
  { id: 2, label: '2. Rounds & Mobile UI' },
  { id: 3, label: '3. Questions Selection' },
  { id: 4, label: '4. Scoring & Overrides' },
  { id: 5, label: '5. Summary & Validate' },
];

function WizardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState(1);

  const [events, setEvents] = useState<EventOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [sets, setSets] = useState<SetOption[]>([]);

  // Step 3 Search / Filter + Quick-Create Question Drawer
  const [qSearch, setQSearch] = useState('');
  const [qDiffFilter, setQDiffFilter] = useState<'ALL' | 'EASY' | 'MEDIUM' | 'HARD'>('ALL');
  const [importOpen, setImportOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickSubjectId, setQuickSubjectId] = useState('');
  const [quickDifficulty, setQuickDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [quickType, setQuickType] = useState<'MULTIPLE_CHOICE' | 'SHORT_ANSWER'>('MULTIPLE_CHOICE');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [quickRefAnswer, setQuickRefAnswer] = useState('');
  const [quickExplanation, setQuickExplanation] = useState('');
  const [quickOpts, setQuickOpts] = useState([
    { optionKey: 'A', optionText: '', isCorrect: true },
    { optionKey: 'B', optionText: '', isCorrect: false },
    { optionKey: 'C', optionText: '', isCorrect: false },
    { optionKey: 'D', optionText: '', isCorrect: false },
  ]);
  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);

  // Step 1
  const [eventId, setEventId] = useState(searchParams.get('eventId') ?? '');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [joinMode, setJoinMode] = useState<'OPEN' | 'PRE_REGISTERED'>('OPEN');
  const [hostDisconnectPolicy, setHostDisconnectPolicy] = useState<
    'AUTO_PAUSE' | 'NOTIFY_ONLY'
  >('AUTO_PAUSE');
  const [allowNegative, setAllowNegative] = useState(true);

  // Step 2–4 Rounds
  const [rounds, setRounds] = useState<RoundDraft[]>([
    {
      id: 'r1',
      title: 'Round 1: Simultaneous Quiz',
      format: 'SIMULTANEOUS_QUIZ',
      mobileOptionDisplayMode: 'LETTER_AND_TEXT',
      defaultTimeLimitSec: 45,
      usePerQuestionTimer: false,
      defaultCorrectPoints: 10,
      defaultWrongPoints: 0,
      defaultUnansweredPoints: 0,
      defaultBonusPoints: 0,
      manualQuestionIds: [],
      questionSetIds: [],
      useRandom: false,
      randomSubjectId: '',
      randomDifficulty: '',
      randomCount: 2,
      overrides: {},
    },
    {
      id: 'r2',
      title: 'Round 2: Buzzer Battle',
      format: 'BUZZER_BATTLE',
      mobileOptionDisplayMode: 'LETTER_ONLY',
      defaultTimeLimitSec: 30,
      usePerQuestionTimer: false,
      defaultCorrectPoints: 20,
      defaultWrongPoints: -5,
      defaultUnansweredPoints: 0,
      defaultBonusPoints: 0,
      manualQuestionIds: [],
      questionSetIds: [],
      useRandom: false,
      randomSubjectId: '',
      randomDifficulty: '',
      randomCount: 2,
      overrides: {},
    },
  ]);
  const [activeRoundIdx, setActiveRoundIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ events: EventOption[] }>('/api/events'),
      apiFetch<{ subjects: SubjectOption[] }>('/api/subjects'),
      apiFetch<{ questions: BankQuestion[] }>('/api/questions'),
      apiFetch<{ questionSets: SetOption[] }>('/api/question-sets'),
    ]).then(([evRes, subjRes, qRes, setRes]) => {
      setEvents(evRes.events);
      if (!eventId && evRes.events[0]) setEventId(evRes.events[0].id);
      setSubjects(subjRes.subjects);
      setQuestions(qRes.questions);
      setSets(setRes.questionSets);
    });
  }, [eventId]);

  const updateRound = (idx: number, patch: Partial<RoundDraft>) => {
    setRounds((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addRound = () => {
    setRounds((prev) => [
      ...prev,
      {
        id: `r${Date.now()}`,
        title: `Round ${prev.length + 1}`,
        format: 'SIMULTANEOUS_QUIZ',
        mobileOptionDisplayMode: 'LETTER_ONLY',
        defaultTimeLimitSec: 30,
        usePerQuestionTimer: false,
        defaultCorrectPoints: 10,
        defaultWrongPoints: 0,
        defaultUnansweredPoints: 0,
        defaultBonusPoints: 0,
        manualQuestionIds: [],
        questionSetIds: [],
        useRandom: false,
        randomSubjectId: '',
        randomDifficulty: '',
        randomCount: 2,
        overrides: {},
      },
    ]);
  };

  const removeRound = (idx: number) => {
    if (rounds.length <= 1) return;
    setRounds((prev) => prev.filter((_, i) => i !== idx));
    setActiveRoundIdx((cur) => Math.max(0, Math.min(cur, rounds.length - 2)));
  };

  const getMatchingPoolCount = (r: RoundDraft) => {
    const taken = new Set<string>(r.manualQuestionIds);
    for (const sid of r.questionSetIds) {
      const s = sets.find((x) => x.id === sid);
      s?.questionIds.forEach((id) => taken.add(id));
    }
    return questions.filter((q) => {
      if (taken.has(q.id)) return false;
      if (r.randomSubjectId && q.subjectId !== r.randomSubjectId) return false;
      if (r.randomDifficulty && q.difficulty !== r.randomDifficulty) return false;
      return true;
    }).length;
  };

  const getEstimatedRoundQuestionCount = (r: RoundDraft) => {
    const unique = new Set<string>(r.manualQuestionIds);
    for (const sid of r.questionSetIds) {
      const s = sets.find((x) => x.id === sid);
      s?.questionIds.forEach((id) => unique.add(id));
    }
    return unique.size + (r.useRandom ? r.randomCount : 0);
  };

  // Step 5 Validation Checklist
  const validationErrors = useMemo(() => {
    const errs: Array<{ step: number; message: string }> = [];
    if (!eventId) errs.push({ step: 1, message: 'Please select an Event.' });
    if (title.trim().length < 2) {
      errs.push({ step: 1, message: 'Competition title must be at least 2 characters.' });
    }
    if (code.trim() && !/^[A-Z0-9-]{4,12}$/.test(code.trim().toUpperCase())) {
      errs.push({ step: 1, message: 'Join Code must be 4-12 uppercase letters/digits.' });
    }
    rounds.forEach((r, idx) => {
      if (r.title.trim().length < 2) {
        errs.push({ step: 2, message: `Round #${idx + 1} requires a title.` });
      }
      const totalQ = getEstimatedRoundQuestionCount(r);
      if (totalQ === 0) {
        errs.push({
          step: 3,
          message: `Round "${r.title}" has 0 questions selected (pick Manual, Set, or Random).`,
        });
      }
      if (r.useRandom) {
        const pool = getMatchingPoolCount(r);
        if (pool < r.randomCount) {
          errs.push({
            step: 3,
            message: `Round "${r.title}" needs ${r.randomCount} random questions, but only ${pool} match in the Bank.`,
          });
        }
      }
      if (r.defaultTimeLimitSec < 5) {
        errs.push({
          step: 4,
          message: `Round "${r.title}" timer must be at least 5 seconds.`,
        });
      }
    });
    return errs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, title, code, rounds, questions, sets]);

  const handleSubmit = async (targetStatus: 'DRAFT' | 'READY') => {
    setServerError(null);
    setSubmitting(true);
    try {
      const payload = {
        eventId,
        title: title.trim(),
        code: code.trim() ? code.trim().toUpperCase() : undefined,
        joinMode,
        hostDisconnectPolicy,
        rankingConfig: {
          allowNegativeTotalScore: allowNegative,
          showLiveLeaderboardToPlayers: false,
          tieBreakers: ['TOTAL_SCORE_DESC', 'CORRECT_COUNT_DESC', 'AVG_RESPONSE_TIME_ASC'],
        },
        status: targetStatus,
        rounds: rounds.map((r) => ({
          title: r.title.trim(),
          format: r.format,
          mobileOptionDisplayMode: r.mobileOptionDisplayMode,
          defaultTimeLimitSec: r.defaultTimeLimitSec,
          usePerQuestionTimer: r.usePerQuestionTimer,
          defaultCorrectPoints: r.defaultCorrectPoints,
          defaultWrongPoints: r.defaultWrongPoints,
          defaultUnansweredPoints: r.defaultUnansweredPoints,
          defaultBonusPoints: r.defaultBonusPoints,
          selectedQuestions: r.manualQuestionIds.map((qid) => ({
            sourceQuestionId: qid,
            selectionMode: 'MANUAL' as const,
            ...r.overrides[qid],
          })),
          questionSetIds: r.questionSetIds,
          randomRule: r.useRandom
            ? {
                subjectId: r.randomSubjectId || null,
                difficulty: (r.randomDifficulty || null) as 'EASY' | 'MEDIUM' | 'HARD' | null,
                count: r.randomCount,
              }
            : null,
        })),
      };

      const res = await apiFetch<{ competition: { id: string } }>(
        '/api/competitions',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      router.push(`/admin/competitions/${res.competition.id}`);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Failed to create competition');
    } finally {
      setSubmitting(false);
    }
  };

  const activeRound = rounds[activeRoundIdx] ?? rounds[0]!;
  const firstSimRound = rounds.find((r) => r.format === 'SIMULTANEOUS_QUIZ');

  return (
    <AdminShell title="Create Competition — 5-Step Setup Wizard">
      <div className="space-y-6 pb-20">
        {/* Horizontal 5-Step Stepper */}
        <SurfaceCard level="surface" padding="sm">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={[
                  'rounded-[8px] border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer',
                  step === s.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-text)]'
                    : step > s.id
                      ? 'border-[var(--status-success-border)] bg-[var(--status-success-soft)] text-[var(--status-success-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
                ].join(' ')}
              >
                {s.label}
              </button>
            ))}
          </div>
        </SurfaceCard>

        {serverError && (
          <div className="rounded-[10px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-sm text-[var(--status-danger-text)]">
            {serverError}
          </div>
        )}

        {/* STEP 1: EVENT & BASIC INFO */}
        {step === 1 && (
          <SurfaceCard level="surface" padding="lg" className="space-y-4 max-w-2xl">
            <h2 className="text-base font-bold">Step 1: Competition Info &amp; Event</h2>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Event *</label>
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="qa-control w-full min-h-11 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Competition Title *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. National Physics & Math Finals 2026"
                className="qa-control w-full min-h-11 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Join Code (Optional — Auto-generated if empty)
                </label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="AUTO (e.g. PHY26A)"
                  className="qa-control w-full min-h-11 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm uppercase"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Host Disconnect Policy
                </label>
                <select
                  value={hostDisconnectPolicy}
                  onChange={(e) =>
                    setHostDisconnectPolicy(e.target.value as 'AUTO_PAUSE' | 'NOTIFY_ONLY')
                  }
                  className="qa-control w-full min-h-11 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
                >
                  <option value="AUTO_PAUSE">AUTO_PAUSE (Pause timer automatically)</option>
                  <option value="NOTIFY_ONLY">NOTIFY_ONLY (Alert referee only)</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Player Join Mode / รูปแบบการเข้าร่วม
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setJoinMode('OPEN')}
                  className={[
                    'rounded-[10px] border p-3 text-left transition-colors cursor-pointer',
                    joinMode === 'OPEN'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]',
                  ].join(' ')}
                >
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    Open (โอเพ่น — ตั้งชื่อเอง)
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    ผู้เล่นกรอกรหัสห้องแล้วตั้งชื่อทีม/ชื่อตัวเองได้เลย ไม่ต้องใช้ PIN
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setJoinMode('PRE_REGISTERED')}
                  className={[
                    'rounded-[10px] border p-3 text-left transition-colors cursor-pointer',
                    joinMode === 'PRE_REGISTERED'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]',
                  ].join(' ')}
                >
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    Pre-Registered (ลงทะเบียนล่วงหน้า + PIN)
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    ผู้จัดเพิ่มรายชื่อทีมไว้ล่วงหน้า และผู้เล่นต้องเลือกทีม + กรอก PIN 4 หลัก
                  </div>
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={allowNegative}
                onChange={(e) => setAllowNegative(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <span>Allow negative total team score</span>
            </label>
          </SurfaceCard>
        )}

        {/* STEP 2: ROUNDS & ROUND 1 MOBILE OPTIONS + LIVE 375PX PREVIEW */}
        {step === 2 && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <SurfaceCard level="surface" padding="lg" className="space-y-4 xl:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Step 2: Rounds &amp; Round 1 Mobile Display</h2>
                <Button size="sm" variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={addRound}>
                  Add Round
                </Button>
              </div>
              <div className="space-y-4">
                {rounds.map((r, idx) => (
                  <div
                    key={r.id}
                    className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone={r.format === 'BUZZER_BATTLE' ? 'purple' : 'primary'}>
                        Round #{idx + 1}
                      </StatusBadge>
                      {rounds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRound(idx)}
                          className="p-1 text-[var(--text-secondary)] hover:text-[var(--status-danger)] cursor-pointer"
                          aria-label="Remove round"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        value={r.title}
                        onChange={(e) => updateRound(idx, { title: e.target.value })}
                        placeholder="Round title"
                        className="qa-control min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                      />
                      <select
                        value={r.format}
                        onChange={(e) =>
                          updateRound(idx, { format: e.target.value as RoundFormat })
                        }
                        className="qa-control min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                      >
                        <option value="SIMULTANEOUS_QUIZ">Simultaneous Quiz</option>
                        <option value="BUZZER_BATTLE">Buzzer Battle (Verbal Only)</option>
                      </select>
                    </div>

                    {r.format === 'SIMULTANEOUS_QUIZ' ? (
                      <div className="rounded-[8px] border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] p-3 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary-text)]">
                          <Smartphone className="h-4 w-4" />
                          <span>Player Remote Option Display (Round-Level — Admin Only)</span>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {(['LETTER_ONLY', 'LETTER_AND_TEXT'] as const).map((mode) => (
                            <label
                              key={mode}
                              className={[
                                'flex items-center gap-2 rounded-[8px] border px-3 py-2 text-xs font-medium cursor-pointer',
                                r.mobileOptionDisplayMode === mode
                                  ? 'border-[var(--accent-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
                              ].join(' ')}
                            >
                              <input
                                type="radio"
                                name={`mobileMode-${r.id}`}
                                checked={r.mobileOptionDisplayMode === mode}
                                onChange={() =>
                                  updateRound(idx, { mobileOptionDisplayMode: mode })
                                }
                                className="accent-[var(--accent-primary)]"
                              />
                              <span>{mode}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Confirmed Mode: VERBAL Only — Player Remote shows BUZZER OPEN / CLOSED / YOU WON / NOT SELECTED with no mobile answer input.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </SurfaceCard>

            {/* Live 375px Mobile Preview */}
            <SurfaceCard level="surface" padding="lg" className="xl:col-span-5 flex flex-col items-center space-y-3">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Live Mobile Preview ({firstSimRound?.mobileOptionDisplayMode ?? 'LETTER_ONLY'})
              </div>
              <div className="w-full max-w-[340px] rounded-[20px] border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 shadow-[var(--shadow-floating)] space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-xs">
                  <span className="font-semibold">Team Alpha</span>
                  <StatusBadge tone="success">Q01</StatusBadge>
                </div>
                <ServerCountdownTimer
                  remainingSec={firstSimRound?.defaultTimeLimitSec ?? 30}
                  totalSec={firstSimRound?.defaultTimeLimitSec ?? 30}
                  variant="player"
                />
                <div
                  className={
                    (firstSimRound?.mobileOptionDisplayMode ?? 'LETTER_ONLY') === 'LETTER_ONLY'
                      ? 'grid grid-cols-2 gap-2.5'
                      : 'space-y-2'
                  }
                >
                  {SAMPLE_ROUND1_QUESTION.options.map((opt) => (
                    <div
                      key={opt.key}
                      className={[
                        'flex items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]',
                        (firstSimRound?.mobileOptionDisplayMode ?? 'LETTER_ONLY') === 'LETTER_ONLY'
                          ? 'min-h-16 justify-center text-xl font-bold'
                          : 'w-full min-h-12 gap-3 px-3 py-2 text-sm',
                      ].join(' ')}
                    >
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[var(--bg-surface)] text-xs font-bold text-[var(--accent-primary-text)]">
                        {opt.key}
                      </span>
                      {(firstSimRound?.mobileOptionDisplayMode ?? 'LETTER_ONLY') ===
                        'LETTER_AND_TEXT' && <MathContentRenderer content={opt.text} />}
                    </div>
                  ))}
                </div>
                <Button variant="primary" fullWidth>
                  CONFIRM ANSWER
                </Button>
              </div>
            </SurfaceCard>
          </div>
        )}

        {/* STEP 3: QUESTIONS SELECTION PER ROUND */}
        {step === 3 && (
          <SurfaceCard level="surface" padding="lg" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">
                  Step 3: เลือกหรือเพิ่มข้อสอบในแต่ละรอบ (Select Questions per Round)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  ติ๊กเลือกจากคลังด้านล่าง, เลือกเป็นชุด, สุ่มอัตโนมัติ หรือกดปุ่ม <strong>+ สร้างข้อสอบใหม่</strong> เพื่อเพิ่มใส่รอบนี้ทันที
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                  onClick={() => setImportOpen(true)}
                >
                  นำเข้า Excel / CSV
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => {
                    if (!quickSubjectId && subjects[0]) setQuickSubjectId(subjects[0].id);
                    setQuickError(null);
                    setQuickOpen(true);
                  }}
                >
                  + สร้างข้อสอบใหม่ใส่รอบนี้ทันที
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {rounds.map((r, idx) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRoundIdx(idx)}
                  className={[
                    'rounded-[8px] border px-3 py-1.5 text-xs font-semibold cursor-pointer',
                    activeRoundIdx === idx
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
                  ].join(' ')}
                >
                  {r.title} ({getEstimatedRoundQuestionCount(r)} Qs)
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Manual Selection */}
              <div className="space-y-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    1. เลือกเองทีละข้อ ({activeRound.manualQuestionIds.length})
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        updateRound(activeRoundIdx, {
                          manualQuestionIds: questions.map((q) => q.id),
                        })
                      }
                      className="text-[var(--accent-primary-text)] hover:underline cursor-pointer"
                    >
                      เลือกทั้งหมด
                    </button>
                    <span className="text-[var(--text-muted)]">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateRound(activeRoundIdx, { manualQuestionIds: [] })
                      }
                      className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                    >
                      ล้าง
                    </button>
                  </div>
                </div>

                {/* Search & Difficulty Filter */}
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      value={qSearch}
                      onChange={(e) => setQSearch(e.target.value)}
                      placeholder="ค้นหาโจทย์..."
                      className="qa-control w-full min-h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-2 text-xs"
                    />
                  </div>
                  <select
                    value={qDiffFilter}
                    onChange={(e) =>
                      setQDiffFilter(e.target.value as 'ALL' | 'EASY' | 'MEDIUM' | 'HARD')
                    }
                    className="qa-control min-h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs"
                  >
                    <option value="ALL">ทุกระดับ</option>
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>

                <div className="max-h-72 space-y-1.5 overflow-y-auto">
                  {questions
                    .filter((q) => {
                      if (qDiffFilter !== 'ALL' && q.difficulty !== qDiffFilter) return false;
                      if (qSearch.trim() && !q.promptText.toLowerCase().includes(qSearch.trim().toLowerCase())) {
                        return false;
                      }
                      return true;
                    })
                    .map((q) => {
                      const checked = activeRound.manualQuestionIds.includes(q.id);
                      return (
                      <label
                        key={q.id}
                        className="flex items-start gap-2 rounded-[6px] p-2 hover:bg-[var(--bg-elevated)] cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? activeRound.manualQuestionIds.filter((id) => id !== q.id)
                              : [...activeRound.manualQuestionIds, q.id];
                            updateRound(activeRoundIdx, { manualQuestionIds: next });
                          }}
                          className="mt-0.5 accent-[var(--accent-primary)]"
                        />
                        <div className="min-w-0">
                          <div className="line-clamp-2">
                            <MathContentRenderer content={q.promptText} />
                          </div>
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            {q.difficulty} • {q.questionType}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Question Sets */}
              <div className="space-y-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  2. Question Sets ({activeRound.questionSetIds.length})
                </div>
                <div className="space-y-2">
                  {sets.map((s) => {
                    const checked = activeRound.questionSetIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? activeRound.questionSetIds.filter((id) => id !== s.id)
                                : [...activeRound.questionSetIds, s.id];
                              updateRound(activeRoundIdx, { questionSetIds: next });
                            }}
                            className="accent-[var(--accent-primary)]"
                          />
                          <span className="font-medium">{s.title}</span>
                        </span>
                        <StatusBadge tone="primary">{s.questionCount} Qs</StatusBadge>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Random Rule */}
              <div className="space-y-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeRound.useRandom}
                    onChange={(e) =>
                      updateRound(activeRoundIdx, { useRandom: e.target.checked })
                    }
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>3. Randomize from Question Bank</span>
                </label>
                {activeRound.useRandom && (
                  <div className="space-y-2.5 text-xs">
                    <select
                      value={activeRound.randomSubjectId}
                      onChange={(e) =>
                        updateRound(activeRoundIdx, { randomSubjectId: e.target.value })
                      }
                      className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5"
                    >
                      <option value="">Any Subject</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activeRound.randomDifficulty}
                      onChange={(e) =>
                        updateRound(activeRoundIdx, { randomDifficulty: e.target.value })
                      }
                      className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5"
                    >
                      <option value="">Any Difficulty</option>
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                    <div className="flex items-center justify-between gap-2">
                      <span>Count to sample:</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={activeRound.randomCount}
                        onChange={(e) =>
                          updateRound(activeRoundIdx, {
                            randomCount: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="qa-tabular w-20 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-center font-bold"
                      />
                    </div>
                    <div className="rounded-[6px] bg-[var(--bg-elevated)] p-2 text-[11px]">
                      Matching available pool:{' '}
                      <strong className="qa-tabular text-[var(--accent-primary-text)]">
                        {getMatchingPoolCount(activeRound)} questions
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </SurfaceCard>
        )}

        {/* STEP 4: SCORING, TIMING & PER-QUESTION OVERRIDES */}
        {step === 4 && (
          <SurfaceCard level="surface" padding="lg" className="space-y-5">
            <h2 className="text-base font-bold">
              Step 4: Scoring, Timing &amp; Per-Question Overrides
            </h2>
            {rounds.map((r, idx) => (
              <div
                key={r.id}
                className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{r.title}</span>
                  <StatusBadge tone={r.format === 'BUZZER_BATTLE' ? 'purple' : 'primary'}>
                    {r.format}
                  </StatusBadge>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[var(--text-secondary)]">Timer (sec)</span>
                    <input
                      type="number"
                      min={5}
                      value={r.defaultTimeLimitSec}
                      onChange={(e) =>
                        updateRound(idx, {
                          defaultTimeLimitSec: Number(e.target.value) || 30,
                        })
                      }
                      className="qa-tabular w-full min-h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--text-secondary)]">Correct Pts</span>
                    <input
                      type="number"
                      value={r.defaultCorrectPoints}
                      onChange={(e) =>
                        updateRound(idx, {
                          defaultCorrectPoints: Number(e.target.value),
                        })
                      }
                      className="qa-tabular w-full min-h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--text-secondary)]">Wrong Pts</span>
                    <input
                      type="number"
                      value={r.defaultWrongPoints}
                      onChange={(e) =>
                        updateRound(idx, { defaultWrongPoints: Number(e.target.value) })
                      }
                      className="qa-tabular w-full min-h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--text-secondary)]">Unanswered</span>
                    <input
                      type="number"
                      value={r.defaultUnansweredPoints}
                      onChange={(e) =>
                        updateRound(idx, {
                          defaultUnansweredPoints: Number(e.target.value),
                        })
                      }
                      className="qa-tabular w-full min-h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[var(--text-secondary)]">Bonus Pts</span>
                    <input
                      type="number"
                      value={r.defaultBonusPoints}
                      onChange={(e) =>
                        updateRound(idx, { defaultBonusPoints: Number(e.target.value) })
                      }
                      className="qa-tabular w-full min-h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                    />
                  </label>
                </div>

                {r.manualQuestionIds.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">
                      Per-Question Score / Time Overrides (Optional)
                    </div>
                    {r.manualQuestionIds.map((qid, qIdx) => {
                      const qObj = questions.find((x) => x.id === qid);
                      const ov = r.overrides[qid] ?? {};
                      return (
                        <div
                          key={qid}
                          className="grid grid-cols-1 gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-xs sm:grid-cols-12 items-center"
                        >
                          <div className="sm:col-span-6 truncate">
                            <span className="mr-1.5 font-bold">Q{qIdx + 1}:</span>
                            <MathContentRenderer content={qObj?.promptText ?? qid} />
                          </div>
                          <input
                            type="number"
                            placeholder={`Time (${r.defaultTimeLimitSec}s)`}
                            value={ov.timeLimitSecOverride ?? ''}
                            onChange={(e) =>
                              updateRound(idx, {
                                overrides: {
                                  ...r.overrides,
                                  [qid]: {
                                    ...ov,
                                    timeLimitSecOverride: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  },
                                },
                              })
                            }
                            className="qa-tabular sm:col-span-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1"
                          />
                          <input
                            type="number"
                            placeholder={`Correct (${r.defaultCorrectPoints})`}
                            value={ov.correctPointsOverride ?? ''}
                            onChange={(e) =>
                              updateRound(idx, {
                                overrides: {
                                  ...r.overrides,
                                  [qid]: {
                                    ...ov,
                                    correctPointsOverride: e.target.value
                                      ? Number(e.target.value)
                                      : null,
                                  },
                                },
                              })
                            }
                            className="qa-tabular sm:col-span-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </SurfaceCard>
        )}

        {/* STEP 5: SUMMARY & VALIDATION CHECKLIST */}
        {step === 5 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <SurfaceCard level="surface" padding="lg" className="space-y-4 lg:col-span-7">
              <h2 className="text-base font-bold">Step 5: Competition Summary</h2>
              <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2 text-sm">
                <div>
                  <span className="text-[var(--text-secondary)]">Title: </span>
                  <strong>{title || '—'}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">Event: </span>
                  {events.find((e) => e.id === eventId)?.title ?? '—'}
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">Host Disconnect Policy: </span>
                  {hostDisconnectPolicy}
                </div>
              </div>
              <div className="space-y-2.5">
                {rounds.map((r, i) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-sm">
                        #{i + 1} {r.title}
                      </div>
                      <div className="text-[var(--text-secondary)]">
                        {r.format} • {getEstimatedRoundQuestionCount(r)} Questions • Timer:{' '}
                        {r.defaultTimeLimitSec}s • +{r.defaultCorrectPoints} / {r.defaultWrongPoints}
                        {r.format === 'SIMULTANEOUS_QUIZ'
                          ? ` • Mobile: ${r.mobileOptionDisplayMode}`
                          : ' • VERBAL Only'}
                      </div>
                    </div>
                    <StatusBadge tone="primary">Immutable Snapshots</StatusBadge>
                  </div>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard level="surface" padding="lg" className="space-y-4 lg:col-span-5">
              <h2 className="text-base font-bold">Validation Checklist</h2>
              {validationErrors.length === 0 ? (
                <div className="rounded-[10px] border border-[var(--status-success-border)] bg-[var(--status-success-soft)] p-4 text-sm text-[var(--status-success-text)] flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>All checks passed! Ready to create competition &amp; lock question snapshots.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {validationErrors.map((err, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]"
                    >
                      <span className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{err.message}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setStep(err.step)}
                        className="shrink-0 font-bold underline cursor-pointer"
                      >
                        Fix →
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-2 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={validationErrors.length > 0}
                  isLoading={submitting}
                  onClick={() => handleSubmit('READY')}
                >
                  Create Competition &amp; Snapshots
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  disabled={validationErrors.length > 0}
                  isLoading={submitting}
                  onClick={() => handleSubmit('DRAFT')}
                >
                  Save as Draft
                </Button>
              </div>
            </SurfaceCard>
          </div>
        )}

        {/* Sticky Wizard Navigation Footer */}
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 lg:left-[240px]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
            <Button
              variant="secondary"
              disabled={step === 1}
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Previous
            </Button>
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Step {step} of 5
            </span>
            {step < 5 ? (
              <Button
                variant="primary"
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => setStep((s) => Math.min(5, s + 1))}
              >
                Next Step
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={validationErrors.length > 0}
                isLoading={submitting}
                onClick={() => handleSubmit('READY')}
              >
                Create Competition
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Quick-Create Question Drawer (Adds to Question Bank + Auto-Selects into Active Round) */}
      <DrawerDialog
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        title={`สร้างข้อสอบใหม่ -> เพิ่มเข้า "${activeRound?.title ?? ''}"`}
        side="right"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setQuickError(null);
            setQuickSaving(true);
            try {
              const subjectId = quickSubjectId || subjects[0]?.id || '';
              const payload =
                quickType === 'MULTIPLE_CHOICE'
                  ? {
                      subjectId,
                      difficulty: quickDifficulty,
                      questionType: 'MULTIPLE_CHOICE',
                      promptText: quickPrompt.trim(),
                      explanation: quickExplanation.trim(),
                      referenceAnswerText: '',
                      tags: [],
                      options: quickOpts.map((o, idx) => ({
                        optionKey: o.optionKey,
                        optionText: o.optionText.trim(),
                        isCorrect: o.isCorrect,
                        orderIndex: idx,
                      })),
                    }
                  : {
                      subjectId,
                      difficulty: quickDifficulty,
                      questionType: 'SHORT_ANSWER',
                      promptText: quickPrompt.trim(),
                      explanation: quickExplanation.trim(),
                      referenceAnswerText: quickRefAnswer.trim(),
                      tags: [],
                      options: [],
                    };

              const res = await apiFetch<{ question: BankQuestion }>('/api/questions', {
                method: 'POST',
                body: JSON.stringify(payload),
              });

              const created = res.question;
              setQuestions((prev) => [created, ...prev]);
              updateRound(activeRoundIdx, {
                manualQuestionIds: Array.from(
                  new Set([created.id, ...activeRound.manualQuestionIds]),
                ),
              });

              // Reset form for quick next entry
              setQuickPrompt('');
              setQuickRefAnswer('');
              setQuickExplanation('');
              setQuickOpts([
                { optionKey: 'A', optionText: '', isCorrect: true },
                { optionKey: 'B', optionText: '', isCorrect: false },
                { optionKey: 'C', optionText: '', isCorrect: false },
                { optionKey: 'D', optionText: '', isCorrect: false },
              ]);
              setQuickOpen(false);
            } catch (err) {
              setQuickError(
                err instanceof ApiError ? err.message : 'ไม่สามารถบันทึกข้อสอบได้ กรุณาตรวจสอบข้อมูล',
              );
            } finally {
              setQuickSaving(false);
            }
          }}
          className="space-y-3.5 text-xs"
        >
          {quickError && (
            <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-2.5 text-[var(--status-danger-text)]">
              {quickError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text-secondary)]">วิชา (Subject)</label>
              <select
                value={quickSubjectId || subjects[0]?.id || ''}
                onChange={(e) => setQuickSubjectId(e.target.value)}
                className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text-secondary)]">ความยาก</label>
              <select
                value={quickDifficulty}
                onChange={(e) =>
                  setQuickDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')
                }
                className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-[var(--text-secondary)]">ประเภทคำถาม</label>
            <select
              value={quickType}
              onChange={(e) =>
                setQuickType(e.target.value as 'MULTIPLE_CHOICE' | 'SHORT_ANSWER')
              }
              className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
            >
              <option value="MULTIPLE_CHOICE">ปรนัย (Multiple Choice A/B/C/D)</option>
              <option value="SHORT_ANSWER">อัตนัย / ตอบสั้น (Short Answer — เหมาะกับ Round 2)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-[var(--text-secondary)]">
              โจทย์คำถาม * (รองรับสมการ LaTeX เช่น $E=mc^2$)
            </label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="พิมพ์โจทย์คำถามที่นี่..."
              className="qa-control w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-sm"
            />
            {quickPrompt.trim() && (
              <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="mb-1 text-[10px] font-semibold text-[var(--text-muted)]">
                  Preview:
                </div>
                <MathContentRenderer content={quickPrompt} />
              </div>
            )}
          </div>

          {quickType === 'MULTIPLE_CHOICE' ? (
            <div className="space-y-2">
              <div className="font-semibold text-[var(--text-secondary)]">
                การ์ดตัวเลือก A / B / C / D (กดวงกลม ✓ เพื่อเลือกข้อที่ถูกต้อง) *
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {quickOpts.map((opt, idx) => {
                  const colors = ['#3985E8', '#20C997', '#D99B16', '#8B7CF6'];
                  const accent = colors[idx % colors.length];
                  return (
                    <div
                      key={opt.optionKey}
                      style={{
                        borderColor: opt.isCorrect ? 'var(--status-success)' : accent,
                      }}
                      className="rounded-[10px] border-2 bg-[var(--bg-canvas)] p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          style={{ backgroundColor: accent }}
                          className="inline-flex h-6 w-7 items-center justify-center rounded-[6px] text-xs font-extrabold text-white"
                        >
                          {opt.optionKey}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickOpts((prev) =>
                              prev.map((o, i) => ({ ...o, isCorrect: i === idx })),
                            )
                          }
                          aria-label={`Mark ${opt.optionKey} correct`}
                          className={[
                            'flex h-6 w-6 items-center justify-center rounded-full border-2 cursor-pointer transition-colors',
                            opt.isCorrect
                              ? 'border-[var(--status-success)] bg-[var(--status-success)] text-white'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-transparent hover:border-[var(--status-success)]',
                          ].join(' ')}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </button>
                      </div>
                      <input
                        required
                        value={opt.optionText}
                        onChange={(e) =>
                          setQuickOpts((prev) =>
                            prev.map((o, i) =>
                              i === idx ? { ...o, optionText: e.target.value } : o,
                            ),
                          )
                        }
                        placeholder={`คำตอบข้อ ${opt.optionKey}...`}
                        className="qa-control w-full min-h-9 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-sm"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="font-semibold text-[var(--text-secondary)]">
                เฉลยอ้างอิงสำหรับกรรมการ (Reference Answer) *
              </label>
              <input
                required
                value={quickRefAnswer}
                onChange={(e) => setQuickRefAnswer(e.target.value)}
                placeholder="พิมพ์คำตอบที่ถูกต้อง..."
                className="qa-control w-full min-h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-sm"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="font-semibold text-[var(--text-secondary)]">
              คำอธิบายเฉลย (ไม่บังคับ)
            </label>
            <textarea
              rows={2}
              value={quickExplanation}
              onChange={(e) => setQuickExplanation(e.target.value)}
              placeholder="อธิบายวิธีคิดสั้น ๆ สำหรับแสดงตอนเฉลย..."
              className="qa-control w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-sm"
            />
          </div>

          <Button type="submit" variant="primary" fullWidth isLoading={quickSaving}>
            บันทึกและเพิ่มเข้าสู่รอบนี้ทันที
          </Button>
        </form>
      </DrawerDialog>

      <BulkImportQuestionsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        subjects={subjects}
        targetRoundTitle={activeRound?.title}
        onImported={(imported) => {
          setQuestions((prev) => [...imported, ...prev]);
          updateRound(activeRoundIdx, {
            manualQuestionIds: Array.from(
              new Set([...imported.map((q) => q.id), ...activeRound.manualQuestionIds]),
            ),
          });
        }}
      />
    </AdminShell>
  );
}

export default function NewCompetitionWizardPage() {
  return (
    <Suspense fallback={null}>
      <WizardInner />
    </Suspense>
  );
}
