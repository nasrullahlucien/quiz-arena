'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Eye,
  Edit3,
  Archive,
  Layers,
  Send,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';
import {
  Button,
  DrawerDialog,
  MathContentRenderer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { BulkImportQuestionsModal } from '@/components/admin/BulkImportQuestionsModal';
import { apiFetch, ApiError } from '@/lib/api';

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface QuestionItem {
  id: string;
  subjectId: string;
  subject: Subject | null;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questionType: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER';
  promptText: string;
  explanation: string;
  referenceAnswerText: string;
  tags: string[];
  usedInCompetitionsCount: number;
  options: Array<{ optionKey: string; optionText: string; isCorrect: boolean }>;
}

interface QuestionSetItem {
  id: string;
  title: string;
}

interface CompSummary {
  id: string;
  title: string;
  rounds: Array<{ id: string; title: string; format: string }>;
}

export default function QuestionBankPage() {
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sets, setSets] = useState<QuestionSetItem[]>([]);
  const [competitions, setCompetitions] = useState<CompSummary[]>([]);

  const [search, setSearch] = useState('');
  const [subjectId, setSubjectId] = useState('ALL');
  const [difficulty, setDifficulty] = useState('ALL');
  const [questionType, setQuestionType] = useState('ALL');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewQuestion, setPreviewQuestion] = useState<QuestionItem | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [targetCompId, setTargetCompId] = useState('');
  const [targetRoundId, setTargetRoundId] = useState('');
  const [addToSetOpen, setAddToSetOpen] = useState(false);
  const [targetSetId, setTargetSetId] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadQuestions = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (subjectId !== 'ALL') params.set('subjectId', subjectId);
    if (difficulty !== 'ALL') params.set('difficulty', difficulty);
    if (questionType !== 'ALL') params.set('questionType', questionType);
    const res = await apiFetch<{ questions: QuestionItem[] }>(
      `/api/questions?${params.toString()}`,
    );
    setQuestions(res.questions);
  }, [search, subjectId, difficulty, questionType]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  useEffect(() => {
    apiFetch<{ subjects: Subject[] }>('/api/subjects').then((r) => setSubjects(r.subjects));
    apiFetch<{ questionSets: QuestionSetItem[] }>('/api/question-sets').then((r) => {
      setSets(r.questionSets);
      if (r.questionSets[0]) setTargetSetId(r.questionSets[0].id);
    });
    apiFetch<{ competitions: CompSummary[] }>('/api/competitions').then((r) => {
      setCompetitions(r.competitions);
      if (r.competitions[0]) {
        setTargetCompId(r.competitions[0].id);
        if (r.competitions[0].rounds[0]) {
          setTargetRoundId(r.competitions[0].rounds[0].id);
        }
      }
    });
  }, []);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === questions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(questions.map((q) => q.id)));
    }
  };

  const runBulk = async (
    action: 'ARCHIVE' | 'ADD_TO_SET' | 'ADD_TO_ROUND',
  ) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      await apiFetch('/api/questions/bulk', {
        method: 'POST',
        body: JSON.stringify({
          questionIds: ids,
          action,
          targetSetId: action === 'ADD_TO_SET' ? targetSetId : undefined,
          targetCompetitionId: action === 'ADD_TO_ROUND' ? targetCompId : undefined,
          targetRoundId: action === 'ADD_TO_ROUND' ? targetRoundId : undefined,
        }),
      });
      setSelectedIds(new Set());
      setQuickAddOpen(false);
      setAddToSetOpen(false);
      setToast(
        action === 'ADD_TO_ROUND'
          ? `Created ${ids.length} immutable question snapshot(s) in round`
          : action === 'ADD_TO_SET'
            ? `Added ${ids.length} question(s) to Question Set`
            : `Archived ${ids.length} question(s)`,
      );
      await loadQuestions();
    } catch (err) {
      setToast(err instanceof ApiError ? err.message : 'Bulk action failed');
    }
  };

  const selectedComp = competitions.find((c) => c.id === targetCompId);

  return (
    <AdminShell
      title="Question Bank"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<FileSpreadsheet className="h-4 w-4" />}
            onClick={() => setImportOpen(true)}
          >
            Import Excel / CSV
          </Button>
          <Link href="/admin/question-sets">
            <Button variant="secondary" size="sm" leftIcon={<Layers className="h-4 w-4" />}>
              Question Sets
            </Button>
          </Link>
          <Link href="/admin/questions/new">
            <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
              New Question
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-4 pb-20">
        {toast && (
          <div className="flex items-center justify-between rounded-[10px] border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-4 py-2.5 text-xs font-medium text-[var(--status-success-text)]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {toast}
            </span>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
              ×
            </button>
          </div>
        )}

        {/* Search & Multi-Filter Bar */}
        <SurfaceCard level="surface" padding="sm" className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search prompt, LaTeX, or tags..."
              className="qa-control qa-focus w-full min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="qa-control qa-focus min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm md:col-span-3"
          >
            <option value="ALL">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="qa-control qa-focus min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm md:col-span-2"
          >
            <option value="ALL">All Difficulty</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
          <select
            value={questionType}
            onChange={(e) => setQuestionType(e.target.value)}
            className="qa-control qa-focus min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm md:col-span-2"
          >
            <option value="ALL">All Types</option>
            <option value="MULTIPLE_CHOICE">Multiple Choice</option>
            <option value="SHORT_ANSWER">Short Answer</option>
          </select>
        </SurfaceCard>

        {/* Questions Table with Bulk Selection */}
        <SurfaceCard level="surface" padding="none" className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs uppercase tracking-wider text-[var(--text-secondary)]">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={questions.length > 0 && selectedIds.size === questions.length}
                    onChange={toggleAll}
                    aria-label="Select all questions"
                    className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3">Prompt (KaTeX Rendered)</th>
                <th className="px-3 py-3">Subject</th>
                <th className="px-3 py-3">Difficulty</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3 text-center">Used</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {questions.map((q) => (
                <tr key={q.id} className="hover:bg-[var(--bg-surface-hover)]">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(q.id)}
                      onChange={() => toggleSelect(q.id)}
                      aria-label={`Select question ${q.id}`}
                      className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                    />
                  </td>
                  <td className="max-w-md px-4 py-3">
                    <div className="line-clamp-2 text-sm text-[var(--text-primary)]">
                      <MathContentRenderer content={q.promptText} />
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                    {q.subject?.code ?? '—'}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      tone={
                        q.difficulty === 'EASY'
                          ? 'success'
                          : q.difficulty === 'MEDIUM'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {q.difficulty}
                    </StatusBadge>
                  </td>
                  <td className="px-3 py-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                    {q.questionType === 'MULTIPLE_CHOICE' ? 'MCQ' : 'Short Answer'}
                  </td>
                  <td className="qa-tabular px-3 py-3 text-center text-xs font-semibold">
                    {q.usedInCompetitionsCount}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => setPreviewQuestion(q)}
                      >
                        Preview
                      </Button>
                      <Link href={`/admin/questions/${q.id}/edit`}>
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                        >
                          Edit
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {questions.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[var(--text-secondary)]">
                    No matching questions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </SurfaceCard>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-[14px] border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-[var(--shadow-floating)]">
          <span className="text-xs font-bold text-[var(--accent-primary-text)]">
            {selectedIds.size} selected
          </span>
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Send className="h-3.5 w-3.5" />}
            disabled={competitions.length === 0}
            onClick={() => setQuickAddOpen(true)}
          >
            Quick Add to Round
          </Button>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Layers className="h-3.5 w-3.5" />}
            disabled={sets.length === 0}
            onClick={() => setAddToSetOpen(true)}
          >
            Add to Set
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<Archive className="h-3.5 w-3.5" />}
            onClick={() => runBulk('ARCHIVE')}
          >
            Archive
          </Button>
        </div>
      )}

      {/* Slide-over 16:9 Host Preview Drawer */}
      <DrawerDialog
        open={Boolean(previewQuestion)}
        onClose={() => setPreviewQuestion(null)}
        title="16:9 Stage Question Preview"
      >
        {previewQuestion && (
          <div className="space-y-4">
            <div className="aspect-video w-full rounded-[12px] border border-[#24344D] bg-[#0B1120] p-4 text-[#F8FAFC] flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>{previewQuestion.subject?.name}</span>
                <span>{previewQuestion.difficulty}</span>
              </div>
              <div className="rounded-[8px] border border-[#24344D] bg-[#111C30] p-3 text-sm leading-relaxed">
                <MathContentRenderer content={previewQuestion.promptText} />
              </div>
              {previewQuestion.questionType === 'MULTIPLE_CHOICE' ? (
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {previewQuestion.options.map((opt) => (
                    <div
                      key={opt.optionKey}
                      className={[
                        'flex items-center gap-2 rounded-[6px] border px-2.5 py-1.5',
                        opt.isCorrect
                          ? 'border-[#20C997] bg-[#20C997]/15'
                          : 'border-[#24344D] bg-[#1B2940]',
                      ].join(' ')}
                    >
                      <span className="font-bold text-[#7BB4FF]">{opt.optionKey}</span>
                      <MathContentRenderer content={opt.optionText} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[6px] border border-[#20C997]/40 bg-[#20C997]/10 p-2 text-xs text-[#4CE4B6]">
                  Reference: <MathContentRenderer content={previewQuestion.referenceAnswerText} />
                </div>
              )}
            </div>
            {previewQuestion.explanation && (
              <SurfaceCard level="elevated" padding="sm" className="text-xs space-y-1">
                <div className="font-semibold text-[var(--text-secondary)]">Explanation</div>
                <MathContentRenderer content={previewQuestion.explanation} />
              </SurfaceCard>
            )}
          </div>
        )}
      </DrawerDialog>

      {/* Quick Add to Competition Round Drawer */}
      <DrawerDialog
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Add Snapshots to Competition Round"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Selected {selectedIds.size} question(s) will be copied as Immutable Snapshots into the target round.
          </p>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Competition</label>
            <select
              value={targetCompId}
              onChange={(e) => {
                setTargetCompId(e.target.value);
                const found = competitions.find((c) => c.id === e.target.value);
                setTargetRoundId(found?.rounds[0]?.id ?? '');
              }}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Target Round</label>
            <select
              value={targetRoundId}
              onChange={(e) => setTargetRoundId(e.target.value)}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            >
              {selectedComp?.rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.format})
                </option>
              ))}
            </select>
          </div>
          <Button
            variant="primary"
            fullWidth
            disabled={!targetCompId || !targetRoundId}
            onClick={() => runBulk('ADD_TO_ROUND')}
          >
            Create Snapshots in Round
          </Button>
        </div>
      </DrawerDialog>

      {/* Add to Question Set Drawer */}
      <DrawerDialog
        open={addToSetOpen}
        onClose={() => setAddToSetOpen(false)}
        title="Add Selected to Question Set"
      >
        <div className="space-y-4">
          <select
            value={targetSetId}
            onChange={(e) => setTargetSetId(e.target.value)}
            className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
          >
            {sets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <Button variant="primary" fullWidth onClick={() => runBulk('ADD_TO_SET')}>
            Add {selectedIds.size} Question(s)
          </Button>
        </div>
      </DrawerDialog>

      <BulkImportQuestionsModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        subjects={subjects}
        onImported={(imported) => {
          setToast(`นำเข้าข้อสอบสำเร็จ ${imported.length} ข้อลงคลังข้อสอบแล้ว`);
          void loadQuestions();
        }}
      />
    </AdminShell>
  );
}
