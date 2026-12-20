'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Save, Monitor, Smartphone, Check } from 'lucide-react';
import {
  Button,
  MathContentRenderer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { apiFetch, ApiError } from '@/lib/api';

interface Subject {
  id: string;
  name: string;
  code: string;
}

export interface QuestionOptionDraft {
  optionKey: string;
  optionText: string;
  isCorrect: boolean;
}

export interface QuestionEditorInitial {
  id?: string;
  subjectId: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questionType: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER';
  promptText: string;
  mediaUrl: string;
  explanation: string;
  referenceAnswerText: string;
  tags: string[];
  options: QuestionOptionDraft[];
}

const OPTION_PALETTES = [
  { border: '#3985E8', badgeBg: '#3985E8', softBg: 'rgba(57, 133, 232, 0.08)' },
  { border: '#20C997', badgeBg: '#20C997', softBg: 'rgba(32, 201, 151, 0.08)' },
  { border: '#F5B942', badgeBg: '#D99B16', softBg: 'rgba(245, 185, 66, 0.09)' },
  { border: '#8B7CF6', badgeBg: '#8B7CF6', softBg: 'rgba(139, 124, 246, 0.08)' },
  { border: '#EF5350', badgeBg: '#EF5350', softBg: 'rgba(239, 83, 80, 0.08)' },
  { border: '#64748B', badgeBg: '#64748B', softBg: 'rgba(100, 116, 139, 0.08)' },
];

const LATEX_CHIPS = [
  { label: '$...$', snippet: ' $x$ ' },
  { label: 'เศษส่วน', snippet: ' $\\frac{a}{b}$ ' },
  { label: 'ยกกำลัง', snippet: ' $x^2$ ' },
  { label: 'รากที่สอง', snippet: ' $\\sqrt{x}$ ' },
  { label: '×', snippet: ' $\\times$ ' },
];

export function QuestionEditorForm({
  initial,
}: {
  initial?: QuestionEditorInitial;
}) {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? '');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>(
    initial?.difficulty ?? 'MEDIUM',
  );
  const [questionType, setQuestionType] = useState<'MULTIPLE_CHOICE' | 'SHORT_ANSWER'>(
    initial?.questionType ?? 'MULTIPLE_CHOICE',
  );
  const [promptText, setPromptText] = useState(
    initial?.promptText ??
      'วัตถุมวล $m = 4\\text{ kg}$ เคลื่อนที่ด้วยความเร็ว $v = 3\\text{ m/s}$ จงหา $E_k = \\frac{1}{2}mv^2$',
  );
  const [mediaUrl, setMediaUrl] = useState(initial?.mediaUrl ?? '');
  const [explanation, setExplanation] = useState(initial?.explanation ?? '');
  const [referenceAnswerText, setReferenceAnswerText] = useState(
    initial?.referenceAnswerText ?? '',
  );
  const [tagsText, setTagsText] = useState((initial?.tags ?? ['physics']).join(', '));
  const [options, setOptions] = useState<QuestionOptionDraft[]>(
    initial?.options.length
      ? initial.options
      : [
          { optionKey: 'A', optionText: '$12\\text{ J}$', isCorrect: false },
          { optionKey: 'B', optionText: '$18\\text{ J}$', isCorrect: true },
          { optionKey: 'C', optionText: '$24\\text{ J}$', isCorrect: false },
          { optionKey: 'D', optionText: '$36\\text{ J}$', isCorrect: false },
        ],
  );
  const [previewTab, setPreviewTab] = useState<'host' | 'mobile'>('host');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ subjects: Subject[] }>('/api/subjects').then((res) => {
      setSubjects(res.subjects);
      if (!subjectId && res.subjects[0]) {
        setSubjectId(res.subjects[0].id);
      }
    });
  }, [subjectId]);

  const setCorrectKey = (idx: number) => {
    setOptions((prev) =>
      prev.map((o, i) => ({ ...o, isCorrect: i === idx })),
    );
  };

  const addOption = () => {
    const nextChar = String.fromCharCode(65 + options.length);
    setOptions((prev) => [
      ...prev,
      { optionKey: nextChar, optionText: '', isCorrect: false },
    ]);
  };

  const removeOption = (idx: number) => {
    setOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        subjectId,
        difficulty,
        questionType,
        promptText,
        mediaUrl: mediaUrl.trim() || null,
        explanation,
        referenceAnswerText,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        options:
          questionType === 'MULTIPLE_CHOICE'
            ? options.map((o, idx) => ({
                optionKey: o.optionKey,
                optionText: o.optionText,
                isCorrect: o.isCorrect,
                orderIndex: idx,
              }))
            : [],
      };

      if (initial?.id) {
        await apiFetch(`/api/questions/${initial.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/questions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      router.push('/admin/questions');
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to save question');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left 55% (7 cols): Editor Form */}
      <SurfaceCard level="surface" padding="lg" className="space-y-4 xl:col-span-7">
        {error && (
          <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-3 text-xs text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Subject *</label>
            <select
              required
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Difficulty</label>
            <div className="grid grid-cols-3 gap-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1 min-h-10">
              {(['EASY', 'MEDIUM', 'HARD'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={[
                    'rounded-[6px] text-[11px] font-bold transition-colors cursor-pointer',
                    difficulty === lvl
                      ? lvl === 'EASY'
                        ? 'bg-[var(--status-success)] text-white'
                        : lvl === 'MEDIUM'
                          ? 'bg-[var(--status-warning)] text-[#0B1120]'
                          : 'bg-[var(--status-danger)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  ].join(' ')}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Question Type</label>
            <select
              value={questionType}
              onChange={(e) =>
                setQuestionType(e.target.value as 'MULTIPLE_CHOICE' | 'SHORT_ANSWER')
              }
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              <option value="MULTIPLE_CHOICE">Multiple Choice (A-D+)</option>
              <option value="SHORT_ANSWER">Short Answer (Round 2 Verbal)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              โจทย์คำถาม (Question Prompt — รองรับสมการ LaTeX) *
            </label>
            <div className="flex flex-wrap items-center gap-1">
              {LATEX_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setPromptText((prev) => prev + chip.snippet)}
                  className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary-text)] cursor-pointer"
                >
                  + {chip.label}
                </button>
              ))}
              <StatusBadge tone="purple">KaTeX Live</StatusBadge>
            </div>
          </div>
          <textarea
            required
            rows={4}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder="พิมพ์โจทย์คำถามที่นี่..."
            className="qa-control qa-focus w-full rounded-[12px] border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 text-base leading-relaxed"
          />
        </div>

        {questionType === 'MULTIPLE_CHOICE' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                การ์ดตัวเลือก A / B / C / D (กดปุ่มวงกลมมุมขวาเพื่อเลือกคำตอบที่ถูก 1 ข้อ)
              </span>
              {options.length < 6 && (
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={addOption}
                >
                  เพิ่มตัวเลือก
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {options.map((opt, idx) => {
                const pal = OPTION_PALETTES[idx % OPTION_PALETTES.length] ?? OPTION_PALETTES[0]!;
                return (
                  <div
                    key={idx}
                    style={{
                      borderColor: opt.isCorrect ? 'var(--status-success)' : pal.border,
                      backgroundColor: pal.softBg,
                    }}
                    className={[
                      'relative rounded-[12px] border-2 p-3 space-y-2.5 transition-all',
                      opt.isCorrect ? 'ring-2 ring-[var(--status-success)]/30' : '',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={opt.optionKey}
                          onChange={(e) =>
                            setOptions((prev) =>
                              prev.map((o, i) =>
                                i === idx
                                  ? { ...o, optionKey: e.target.value.toUpperCase() }
                                  : o,
                              ),
                            )
                          }
                          maxLength={4}
                          style={{ backgroundColor: pal.badgeBg }}
                          className="h-7 w-9 rounded-[6px] text-center text-xs font-extrabold text-white"
                        />
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          {opt.isCorrect ? 'คำตอบที่ถูกต้อง' : `ตัวเลือก ${opt.optionKey}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCorrectKey(idx)}
                          aria-label={`Mark option ${opt.optionKey} as correct`}
                          className={[
                            'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors cursor-pointer',
                            opt.isCorrect
                              ? 'border-[var(--status-success)] bg-[var(--status-success)] text-white'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-transparent hover:border-[var(--status-success)]',
                          ].join(' ')}
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                        </button>
                        {options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeOption(idx)}
                            className="p-1 text-[var(--text-secondary)] hover:text-[var(--status-danger)] cursor-pointer"
                            aria-label="Remove option"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <input
                      required
                      value={opt.optionText}
                      onChange={(e) =>
                        setOptions((prev) =>
                          prev.map((o, i) =>
                            i === idx ? { ...o, optionText: e.target.value } : o,
                          ),
                        )
                      }
                      placeholder={`พิมพ์คำตอบข้อ ${opt.optionKey} (รองรับ $LaTeX$)...`}
                      className="w-full min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                    />
                    {opt.optionText.includes('$') && (
                      <div className="rounded-[6px] bg-[var(--bg-surface)]/80 px-2.5 py-1 text-xs">
                        <MathContentRenderer content={opt.optionText} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Reference Answer (Shown only to Referee for Verbal Judging) *
            </label>
            <input
              required
              value={referenceAnswerText}
              onChange={(e) => setReferenceAnswerText(e.target.value)}
              placeholder="e.g. $12$ or Newton's Second Law"
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Image URL (Optional)
            </label>
            <input
              type="url"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="https://..."
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Tags (comma separated)
            </label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="mechanics, energy"
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">
            Answer Explanation (Shown on Answer Reveal)
          </label>
          <textarea
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            className="qa-control qa-focus w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => router.push('/admin/questions')}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={saving}
            leftIcon={<Save className="h-4 w-4" />}
          >
            {initial?.id ? 'Save Changes (Bank Only)' : 'Save to Question Bank'}
          </Button>
        </div>
      </SurfaceCard>

      {/* Right 45% (5 cols): Live 16:9 Host Preview + Mobile Preview */}
      <div className="space-y-4 xl:col-span-5">
        <SurfaceCard level="surface" padding="md" className="sticky top-20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Live Stage Preview (KaTeX)</h2>
            <div className="flex gap-1 rounded-[8px] bg-[var(--bg-canvas)] p-1 border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setPreviewTab('host')}
                className={[
                  'inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-xs font-semibold cursor-pointer',
                  previewTab === 'host'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-secondary)]',
                ].join(' ')}
              >
                <Monitor className="h-3.5 w-3.5" /> 16:9 Host
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('mobile')}
                className={[
                  'inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-xs font-semibold cursor-pointer',
                  previewTab === 'mobile'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-secondary)]',
                ].join(' ')}
              >
                <Smartphone className="h-3.5 w-3.5" /> Mobile
              </button>
            </div>
          </div>

          {previewTab === 'host' ? (
            <div className="aspect-video w-full rounded-[12px] border border-[var(--border-strong)] bg-[#0B1120] p-5 text-[#F8FAFC] flex flex-col justify-between overflow-hidden">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>QUIZ ARENA • PROJECTOR PREVIEW</span>
                <span className="rounded-full bg-[#8B7CF6]/20 px-2 py-0.5 text-[#B4A9FA]">
                  {difficulty}
                </span>
              </div>
              <div className="my-2 rounded-[10px] border border-[#24344D] bg-[#111C30] p-4 text-sm leading-relaxed">
                <MathContentRenderer content={promptText || 'Enter prompt...'} />
              </div>
              {questionType === 'MULTIPLE_CHOICE' ? (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {options.map((opt, idx) => (
                    <div
                      key={idx}
                      className={[
                        'flex items-center gap-2 rounded-[8px] border px-2.5 py-2',
                        opt.isCorrect
                          ? 'border-[#20C997] bg-[#20C997]/15'
                          : 'border-[#24344D] bg-[#1B2940]',
                      ].join(' ')}
                    >
                      <span className="font-bold text-[#7BB4FF]">{opt.optionKey}</span>
                      <MathContentRenderer content={opt.optionText || '—'} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[8px] border border-[#20C997]/40 bg-[#20C997]/10 px-3 py-2 text-xs text-[#4CE4B6]">
                  Referee Key: <MathContentRenderer content={referenceAnswerText || '—'} />
                </div>
              )}
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[320px] rounded-[18px] border-2 border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
              <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                <span>Player Remote (LETTER_AND_TEXT)</span>
                <span>Q01</span>
              </div>
              {questionType === 'MULTIPLE_CHOICE' ? (
                <div className="space-y-1.5">
                  {options.map((opt, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                    >
                      <span className="font-bold text-[var(--accent-primary-text)]">
                        {opt.optionKey}
                      </span>
                      <MathContentRenderer content={opt.optionText || '—'} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  Round 2 Buzzer (VERBAL Only — No Mobile Answer Input)
                </div>
              )}
            </div>
          )}

          {initial?.id && (
            <p className="text-[11px] text-[var(--text-secondary)]">
              Snapshot Protection: Updating this question in the Bank will NOT alter any existing Competition Question Snapshots.
            </p>
          )}
        </SurfaceCard>
      </div>
    </form>
  );
}
