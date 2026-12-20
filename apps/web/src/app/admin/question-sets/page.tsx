'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Layers } from 'lucide-react';
import {
  Button,
  DrawerDialog,
  MathContentRenderer,
  StatusBadge,
  SurfaceCard,
} from '@quiz-arena/ui';
import { AdminShell } from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/api';

interface QuestionSetRow {
  id: string;
  title: string;
  description: string;
  questionCount: number;
  questions: Array<{ id: string; promptText: string; difficulty: string }>;
}

interface BankQ {
  id: string;
  promptText: string;
  difficulty: string;
}

export default function QuestionSetsPage() {
  const [sets, setSets] = useState<QuestionSetRow[]>([]);
  const [bank, setBank] = useState<BankQ[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [sRes, qRes] = await Promise.all([
      apiFetch<{ questionSets: QuestionSetRow[] }>('/api/question-sets'),
      apiFetch<{ questions: BankQ[] }>('/api/questions'),
    ]);
    setSets(sRes.questionSets);
    setBank(qRes.questions);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/question-sets', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          questionIds: Array.from(pickedIds),
        }),
      });
      setTitle('');
      setDescription('');
      setPickedIds(new Set());
      setDrawerOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/question-sets/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <AdminShell
      title="Question Set Management"
      actions={
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setDrawerOpen(true)}
        >
          New Question Set
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sets.map((s) => (
          <SurfaceCard key={s.id} level="surface" padding="md" className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold">{s.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge tone="primary">{s.questionCount} Qs</StatusBadge>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  className="p-1 text-[var(--text-secondary)] hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Delete question set"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            {s.description && (
              <p className="text-xs text-[var(--text-secondary)]">{s.description}</p>
            )}
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5">
              {s.questions.slice(0, 3).map((q, i) => (
                <div
                  key={q.id}
                  className="truncate text-xs text-[var(--text-primary)]"
                >
                  <span className="mr-1.5 text-[var(--text-secondary)]">#{i + 1}</span>
                  <MathContentRenderer content={q.promptText} />
                </div>
              ))}
              {s.questions.length > 3 && (
                <div className="text-[11px] text-[var(--text-secondary)]">
                  +{s.questions.length - 3} more questions
                </div>
              )}
            </div>
          </SurfaceCard>
        ))}
      </div>

      <DrawerDialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Create Question Set"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Set Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="qa-control w-full min-h-10 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="qa-control w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Pick Questions ({pickedIds.size} selected)
            </label>
            <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              {bank.map((q) => (
                <label
                  key={q.id}
                  className="flex items-start gap-2 rounded-[6px] p-2 hover:bg-[var(--bg-elevated)] cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={pickedIds.has(q.id)}
                    onChange={() =>
                      setPickedIds((prev) => {
                        const n = new Set(prev);
                        if (n.has(q.id)) n.delete(q.id);
                        else n.add(q.id);
                        return n;
                      })
                    }
                    className="mt-0.5 accent-[var(--accent-primary)]"
                  />
                  <span className="line-clamp-2">
                    <MathContentRenderer content={q.promptText} />
                  </span>
                </label>
              ))}
            </div>
          </div>
          <Button type="submit" variant="primary" fullWidth isLoading={saving}>
            Create Question Set
          </Button>
        </form>
      </DrawerDialog>
    </AdminShell>
  );
}
