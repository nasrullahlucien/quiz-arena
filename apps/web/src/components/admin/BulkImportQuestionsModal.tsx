'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ClipboardPaste,
} from 'lucide-react';
import {
  Button,
  DrawerDialog,
  MathContentRenderer,
  StatusBadge,
} from '@quiz-arena/ui';
import { apiFetch, ApiError } from '@/lib/api';

export interface ImportSubjectOption {
  id: string;
  name: string;
  code: string;
}

export interface ImportedQuestionItem {
  id: string;
  subjectId: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  questionType: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER';
  promptText: string;
  options: Array<{ optionKey: string; optionText: string }>;
}

interface ParsedRow {
  rowNumber: number;
  promptText: string;
  questionType: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  subjectId: string;
  subjectCode: string;
  options: Array<{
    optionKey: string;
    optionText: string;
    isCorrect: boolean;
    orderIndex: number;
  }>;
  referenceAnswerText: string;
  explanation: string;
  error: string | null;
}

interface BulkImportQuestionsModalProps {
  open: boolean;
  onClose: () => void;
  subjects: ImportSubjectOption[];
  targetRoundTitle?: string;
  onImported: (questions: ImportedQuestionItem[]) => void;
}

const TEMPLATE_CSV = [
  'Question,Option A,Option B,Option C,Option D,Correct,Type,Difficulty,Subject Code,Explanation',
  '"วัตถุมวล $m = 4\\text{ kg}$ เคลื่อนที่ด้วยความเร็ว $v = 3\\text{ m/s}$ มีพลังงานจลน์กี่จูล?","$12\\text{ J}$","$18\\text{ J}$","$24\\text{ J}$","$36\\text{ J}$",B,MC,EASY,PHYS,"แทนค่า $E_k = \\frac{1}{2}(4)(3)^2 = 18\\text{ J}$"',
  '"ค่าของ $\\log_{10}(1000)$ เท่ากับข้อใด?",1,2,3,4,C,MC,EASY,MATH,"$10^3 = 1000$ ดังนั้นคำตอบคือ 3"',
  '"ออร์แกเนลล์ใดทำหน้าที่สร้างพลังงาน ATP ให้กับเซลล์?",,,,,ไมโทคอนเดรีย (Mitochondria),SHORT,MEDIUM,BIO,"ไมโทคอนเดรียเป็นแหล่งสร้างพลังงานหลักของเซลล์ (เหมาะสำหรับ Round 2 Buzzer)"',
].join('\r\n');

function parseDelimitedTable(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  // Auto-detect Tab (Excel/Google Sheets copy-paste) vs Comma (CSV)
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const delimiter =
    firstLine.includes('\t') && firstLine.split('\t').length >= 3 ? '\t' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === '') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function BulkImportQuestionsModal({
  open,
  onClose,
  subjects,
  targetRoundTitle,
  onImported,
}: BulkImportQuestionsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [defaultSubjectId, setDefaultSubjectId] = useState('');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fallbackSubjectId = defaultSubjectId || subjects[0]?.id || '';

  const parsedRows = useMemo<ParsedRow[]>(() => {
    const matrix = parseDelimitedTable(rawText);
    if (matrix.length === 0) return [];

    // Skip header row if first cell looks like a header
    const firstCell = (matrix[0]?.[0] ?? '').toLowerCase();
    const startIdx =
      firstCell.includes('question') ||
      firstCell.includes('prompt') ||
      firstCell.includes('โจทย์') ||
      firstCell.includes('คำถาม')
        ? 1
        : 0;

    return matrix.slice(startIdx).map((cols, idx) => {
      const rowNumber = idx + 1;
      const promptText = (cols[0] ?? '').trim();
      const optA = (cols[1] ?? '').trim();
      const optB = (cols[2] ?? '').trim();
      const optC = (cols[3] ?? '').trim();
      const optD = (cols[4] ?? '').trim();
      const correctRaw = (cols[5] ?? '').trim();
      const typeRaw = (cols[6] ?? '').trim().toUpperCase();
      const diffRaw = (cols[7] ?? '').trim().toUpperCase();
      const subjRaw = (cols[8] ?? '').trim().toUpperCase();
      const explanation = (cols[9] ?? '').trim();

      const hasOptions = [optA, optB, optC, optD].filter(Boolean).length >= 2;
      const questionType: 'MULTIPLE_CHOICE' | 'SHORT_ANSWER' =
        typeRaw === 'SHORT' || typeRaw === 'SHORT_ANSWER' || (!hasOptions && correctRaw.length > 1)
          ? 'SHORT_ANSWER'
          : 'MULTIPLE_CHOICE';

      const difficulty: 'EASY' | 'MEDIUM' | 'HARD' =
        diffRaw === 'EASY' || diffRaw === 'MEDIUM' || diffRaw === 'HARD'
          ? diffRaw
          : 'MEDIUM';

      const matchedSubj =
        subjects.find(
          (s) =>
            s.code.toUpperCase() === subjRaw ||
            s.name.toUpperCase().includes(subjRaw && subjRaw.length >= 2 ? subjRaw : '___NONE___'),
        ) ?? subjects.find((s) => s.id === fallbackSubjectId) ?? subjects[0];

      const subjectId = matchedSubj?.id ?? fallbackSubjectId;
      const subjectCode = matchedSubj?.code ?? 'GEN';

      let rowError: string | null = null;
      if (promptText.length < 3) {
        rowError = 'โจทย์สั้นเกินไปหรือว่างเปล่า';
      } else if (!subjectId) {
        rowError = 'ไม่พบหมวดวิชา';
      }

      const rawOptions = [
        { optionKey: 'A', optionText: optA },
        { optionKey: 'B', optionText: optB },
        { optionKey: 'C', optionText: optC },
        { optionKey: 'D', optionText: optD },
      ].filter((o) => o.optionText.length > 0);

      let options: ParsedRow['options'] = [];
      let referenceAnswerText = '';

      if (questionType === 'MULTIPLE_CHOICE') {
        const correctKey = correctRaw.toUpperCase().replace(/[^A-D]/g, '');
        if (rawOptions.length < 2) {
          rowError = rowError ?? 'ข้อปรนัยต้องมีอย่างน้อย 2 ตัวเลือก (A, B)';
        } else if (!rawOptions.some((o) => o.optionKey === correctKey)) {
          rowError =
            rowError ??
            `ช่อง Correct ต้องระบุ A/B/C/D ให้ตรงกับตัวเลือก (พบ "${correctRaw || 'ว่าง'}")`;
        }
        options = rawOptions.map((o, oIdx) => ({
          ...o,
          isCorrect: o.optionKey === correctKey,
          orderIndex: oIdx,
        }));
      } else {
        referenceAnswerText = correctRaw;
        if (!referenceAnswerText) {
          rowError = rowError ?? 'ข้ออัตนัยต้องระบุเฉลยในช่อง Correct';
        }
      }

      return {
        rowNumber,
        promptText,
        questionType,
        difficulty,
        subjectId,
        subjectCode,
        options,
        referenceAnswerText,
        explanation,
        error: rowError,
      };
    });
  }, [rawText, subjects, fallbackSubjectId]);

  const validRows = useMemo(() => parsedRows.filter((r) => !r.error), [parsedRows]);
  const errorRows = useMemo(() => parsedRows.filter((r) => Boolean(r.error)), [parsedRows]);

  const handleDownloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + TEMPLATE_CSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz-arena-question-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setFileName(file.name);
    const text = await file.text();
    setRawText(text);
  };

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const payload = {
        questions: validRows.map((r) => ({
          subjectId: r.subjectId,
          difficulty: r.difficulty,
          questionType: r.questionType,
          promptText: r.promptText,
          explanation: r.explanation,
          referenceAnswerText: r.referenceAnswerText,
          tags: ['csv-import'],
          options: r.options,
        })),
      };

      const res = await apiFetch<{
        importedCount: number;
        questions: ImportedQuestionItem[];
      }>('/api/questions/import', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      onImported(res.questions);
      setRawText('');
      setFileName(null);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'ไม่สามารถนำเข้าข้อสอบได้ กรุณาลองใหม่',
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <DrawerDialog
      open={open}
      onClose={onClose}
      title={
        targetRoundTitle
          ? `นำเข้าข้อสอบจาก Excel / CSV -> "${targetRoundTitle}"`
          : 'นำเข้าข้อสอบแบบกลุ่มจาก Excel / CSV (สไตล์ Kahoot)'
      }
      side="right"
    >
      <div className="space-y-4 text-xs">
        {/* Step 1: Download Template */}
        <div className="rounded-[10px] border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[var(--accent-primary-text)]">
              <FileSpreadsheet className="h-4 w-4" />
              <span>ขั้นที่ 1: ดาวน์โหลดไฟล์ตัวอย่าง (รองรับ Excel ภาษาไทย + LaTeX)</span>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            เปิดด้วย Microsoft Excel หรือ Google Sheets แล้วกรอกโจทย์และตัวเลือก A/B/C/D จากนั้นบันทึกเป็น <strong>CSV UTF-8 (.csv)</strong> หรือก๊อปปี้จากตารางมาวางตรง ๆ ได้เลย
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={handleDownloadTemplate}
            >
              ดาวน์โหลด Template CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setRawText(TEMPLATE_CSV);
                setFileName('sample-template.csv');
              }}
            >
              ลองโหลดข้อมูลตัวอย่างดู Preview
            </Button>
          </div>
        </div>

        {/* Default Subject Picker */}
        <div className="flex items-center justify-between gap-2">
          <label className="font-semibold text-[var(--text-secondary)]">
            วิชาเริ่มต้น (กรณีไม่ได้ระบุ Subject Code):
          </label>
          <select
            value={fallbackSubjectId}
            onChange={(e) => setDefaultSubjectId(e.target.value)}
            className="qa-control min-h-8 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Step 2: Upload File OR Direct Paste from Excel/Google Sheets */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1 rounded-[8px] bg-[var(--bg-canvas)] p-1">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={`flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 font-semibold cursor-pointer ${
                inputMode === 'file'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              อัปโหลดไฟล์ .CSV
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 font-semibold cursor-pointer ${
                inputMode === 'paste'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              วางจาก Excel / Sheets
            </button>
          </div>

          {inputMode === 'file' ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFileSelected(e.dataTransfer.files?.[0] ?? null);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 text-center hover:border-[var(--accent-primary)] cursor-pointer transition-colors"
            >
              <Upload className="h-7 w-7 text-[var(--accent-primary)]" />
              <div className="font-semibold text-[var(--text-primary)]">
                {fileName ? `เลือกไฟล์แล้ว: ${fileName}` : 'คลิกเลือกไฟล์ หรือลากไฟล์ .CSV มาวางที่นี่'}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                รองรับสูงสุด 200 ข้อต่อครั้ง (UTF-8 CSV / TSV)
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                className="hidden"
                onChange={(e) => void handleFileSelected(e.target.files?.[0] ?? null)}
              />
            </div>
          ) : (
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => {
                setFileName(null);
                setRawText(e.target.value);
              }}
              placeholder="คัดลอกตารางจาก Excel หรือ Google Sheets แล้วกด Cmd+V / Ctrl+V วางที่นี่ได้เลย..."
              className="qa-control w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px]"
            />
          )}
        </div>

        {error && (
          <div className="rounded-[8px] border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] p-2.5 text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        {/* Step 3: Live Validation & Preview */}
        {parsedRows.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--text-primary)]">
                ขั้นที่ 3: ตรวจสอบตัวอย่าง ({parsedRows.length} แถว)
              </span>
              <div className="flex items-center gap-1.5">
                <StatusBadge tone="success" icon="success">
                  พร้อมนำเข้า {validRows.length} ข้อ
                </StatusBadge>
                {errorRows.length > 0 && (
                  <StatusBadge tone="danger" icon="danger">
                    พบข้อผิดพลาด {errorRows.length} แถว
                  </StatusBadge>
                )}
              </div>
            </div>

            <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              {parsedRows.map((row) => (
                <div
                  key={row.rowNumber}
                  className={`rounded-[8px] border p-2.5 ${
                    row.error
                      ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {row.error ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--status-danger)]" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-success)]" />
                        )}
                        <span className="font-bold">ข้อ {row.rowNumber}</span>
                        <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px]">
                          {row.subjectCode} • {row.difficulty} • {row.questionType === 'SHORT_ANSWER' ? 'SHORT' : 'MC'}
                        </span>
                      </div>
                      <div className="mt-1 line-clamp-2 text-[var(--text-primary)]">
                        <MathContentRenderer content={row.promptText || '(ว่าง)'} />
                      </div>
                      {row.error ? (
                        <div className="mt-1 font-semibold text-[var(--status-danger-text)]">
                          {row.error}
                        </div>
                      ) : row.questionType === 'MULTIPLE_CHOICE' ? (
                        <div className="mt-1 text-[11px] text-[var(--status-success-text)]">
                          เฉลย: ข้อ {row.options.find((o) => o.isCorrect)?.optionKey} ({row.options.length} ตัวเลือก)
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] text-[var(--status-success-text)]">
                          เฉลยอ้างอิง: {row.referenceAnswerText}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Submit Button */}
        <Button
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={importing}
          disabled={validRows.length === 0}
          onClick={handleImport}
        >
          {targetRoundTitle
            ? `นำเข้า ${validRows.length} ข้อ + เพิ่มเข้าสู่รอบนี้ทันที`
            : `นำเข้า ${validRows.length} ข้อลงคลังข้อสอบ`}
        </Button>
      </div>
    </DrawerDialog>
  );
}
