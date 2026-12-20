'use client';

import React from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { QuestionEditorForm } from '@/components/admin/QuestionEditorForm';

export default function NewQuestionPage() {
  return (
    <AdminShell title="New Question (LaTeX Editor)">
      <QuestionEditorForm />
    </AdminShell>
  );
}
