'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AdminShell } from '@/components/admin/AdminShell';
import {
  QuestionEditorForm,
  type QuestionEditorInitial,
} from '@/components/admin/QuestionEditorForm';
import { apiFetch } from '@/lib/api';

export default function EditQuestionPage() {
  const params = useParams<{ id: string }>();
  const [initial, setInitial] = useState<QuestionEditorInitial | null>(null);

  useEffect(() => {
    if (!params.id) return;
    apiFetch<{ question: QuestionEditorInitial & { mediaUrl: string | null } }>(
      `/api/questions/${params.id}`,
    ).then((res) => {
      setInitial({
        ...res.question,
        mediaUrl: res.question.mediaUrl ?? '',
      });
    });
  }, [params.id]);

  return (
    <AdminShell title="Edit Question (Question Bank)">
      {initial ? (
        <QuestionEditorForm initial={initial} />
      ) : (
        <div className="text-sm text-[var(--text-secondary)]">Loading question...</div>
      )}
    </AdminShell>
  );
}
