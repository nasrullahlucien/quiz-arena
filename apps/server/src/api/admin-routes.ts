import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  assignRefereeSchema,
  bulkQuestionActionSchema,
  createCompetitionWizardSchema,
  createEventSchema,
  createQuestionSchema,
  createQuestionSetSchema,
  createTeamSchema,
  createUserSchema,
  updateCompetitionJoinModeSchema,
  updateCompetitionQuestionOverrideSchema,
  updateCompetitionStatusSchema,
  updateEventSchema,
  updateQuestionSetSchema,
  updateRoundConfigSchema,
  updateSystemSettingsSchema,
  updateUserSchema,
} from '@quiz-arena/shared';
import { hashPassword } from '../auth/crypto.js';
import { primaryRoleOf, requireRoles } from '../auth/rbac.js';
import { liveEngine } from '../domain/live-engine.js';
import { arenaStore } from '../infrastructure/store/local-store.js';
import type {
  CompetitionQuestionSnapshot,
  CompetitionRecord,
  CompetitionRoundRecord,
  QuestionBankRecord,
} from '../infrastructure/store/types.js';

function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

function generatePin(): string {
  return String(crypto.randomInt(1000, 9999));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function effectiveJoinMode(comp: CompetitionRecord): 'OPEN' | 'PRE_REGISTERED' {
  return comp.joinMode ?? (comp.teams.length === 0 ? 'OPEN' : 'PRE_REGISTERED');
}

function computeReadiness(comp: CompetitionRecord) {
  const issues: string[] = [];
  if (comp.rounds.length === 0) issues.push('NO_ROUNDS');
  const emptyRounds = comp.rounds.filter((r) => r.questions.length === 0);
  if (emptyRounds.length > 0) issues.push('ROUND_MISSING_QUESTIONS');
  if (effectiveJoinMode(comp) === 'PRE_REGISTERED' && comp.teams.length === 0) {
    issues.push('NO_TEAMS');
  }
  if (comp.referees.length === 0) issues.push('NO_REFEREES');
  return {
    isReady: issues.length === 0,
    issues,
    totalRounds: comp.rounds.length,
    totalQuestions: comp.rounds.reduce((sum, r) => sum + r.questions.length, 0),
    totalTeams: comp.teams.length,
    totalReferees: comp.referees.length,
  };
}

export async function registerAdminRoutes(app: FastifyInstance) {
  const adminOnly = [requireRoles(['SUPER_ADMIN', 'ADMIN'])];
  const superAdminOnly = [requireRoles(['SUPER_ADMIN'])];
  const staffAny = [requireRoles(['SUPER_ADMIN', 'ADMIN', 'REFEREE'])];

  // ==========================================================================
  // DASHBOARD SUMMARY (A2)
  // ==========================================================================
  app.get('/api/admin/dashboard', { preHandler: adminOnly }, async () => {
    const { competitions, events, questions, questionSets, auditLogs } =
      arenaStore.data;

    const statusCounts = {
      LIVE: 0,
      PAUSED: 0,
      READY: 0,
      DRAFT: 0,
      FINISHED: 0,
    };
    for (const c of competitions) {
      statusCounts[c.status] += 1;
    }

    const liveCompetitions = competitions
      .filter((c) => c.status === 'LIVE' || c.status === 'PAUSED')
      .map((c) => ({
        id: c.id,
        title: c.title,
        code: c.code,
        status: c.status,
        eventTitle:
          events.find((e) => e.id === c.eventId)?.title ?? 'Unknown Event',
        readiness: computeReadiness(c),
        liveState: c.liveState,
      }));

    const upcomingCompetitions = competitions
      .filter((c) => c.status === 'READY' || c.status === 'DRAFT')
      .map((c) => ({
        id: c.id,
        title: c.title,
        code: c.code,
        status: c.status,
        eventTitle:
          events.find((e) => e.id === c.eventId)?.title ?? 'Unknown Event',
        readiness: computeReadiness(c),
        updatedAt: c.updatedAt,
      }));

    return {
      statusCounts,
      totals: {
        events: events.length,
        questions: questions.filter((q) => !q.isArchived).length,
        questionSets: questionSets.length,
        competitions: competitions.length,
      },
      liveCompetitions,
      upcomingCompetitions,
      recentActivities: auditLogs.slice(0, 12),
    };
  });

  // ==========================================================================
  // SUBJECTS
  // ==========================================================================
  app.get('/api/subjects', { preHandler: staffAny }, async () => {
    return { subjects: arenaStore.data.subjects };
  });

  // ==========================================================================
  // EVENTS (A3 & A4)
  // ==========================================================================
  app.get('/api/events', { preHandler: adminOnly }, async (request) => {
    const query = request.query as { search?: string; status?: string };
    let items = arenaStore.data.events.slice();
    if (query.status && query.status !== 'ALL') {
      items = items.filter((e) => e.status === query.status);
    }
    if (query.search?.trim()) {
      const q = query.search.trim().toLowerCase();
      items = items.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.organizer.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q),
      );
    }

    return {
      events: items.map((ev) => ({
        ...ev,
        competitionCount: arenaStore.data.competitions.filter(
          (c) => c.eventId === ev.id,
        ).length,
      })),
    };
  });

  app.get('/api/events/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const event = arenaStore.data.events.find((e) => e.id === id);
    if (!event) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Event not found' });
    }
    const competitions = arenaStore.data.competitions
      .filter((c) => c.eventId === id)
      .map((c) => ({
        ...c,
        readiness: computeReadiness(c),
      }));
    return { event, competitions };
  });

  app.post('/api/events', { preHandler: adminOnly }, async (request, reply) => {
    const parsed = createEventSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const user = request.staffUser!;
    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      title: parsed.data.title,
      description: parsed.data.description ?? '',
      organizer: parsed.data.organizer ?? '',
      startDate: parsed.data.startDate ?? null,
      endDate: parsed.data.endDate ?? null,
      status: parsed.data.status,
      createdBy: user.sub,
      createdAt: now,
      updatedAt: now,
    };

    arenaStore.data.events.unshift(record);
    arenaStore.appendAudit({
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'EVENT_CREATED',
      entityType: 'event',
      entityId: record.id,
      afterState: record,
    });

    return reply.code(201).send({ event: record });
  });

  app.patch('/api/events/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateEventSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const event = arenaStore.data.events.find((e) => e.id === id);
    if (!event) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Event not found' });
    }

    const before = { ...event };
    Object.assign(event, parsed.data, { updatedAt: new Date().toISOString() });
    const user = request.staffUser!;
    arenaStore.appendAudit({
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'EVENT_UPDATED',
      entityType: 'event',
      entityId: event.id,
      beforeState: before,
      afterState: event,
    });

    return { event };
  });

  // ==========================================================================
  // QUESTION BANK (A10 & A11)
  // ==========================================================================
  app.get('/api/questions', { preHandler: adminOnly }, async (request) => {
    const query = request.query as {
      search?: string;
      subjectId?: string;
      difficulty?: string;
      questionType?: string;
      includeArchived?: string;
    };

    let items = arenaStore.data.questions.slice();
    if (query.includeArchived !== 'true') {
      items = items.filter((q) => !q.isArchived);
    }
    if (query.subjectId && query.subjectId !== 'ALL') {
      items = items.filter((q) => q.subjectId === query.subjectId);
    }
    if (query.difficulty && query.difficulty !== 'ALL') {
      items = items.filter((q) => q.difficulty === query.difficulty);
    }
    if (query.questionType && query.questionType !== 'ALL') {
      items = items.filter((q) => q.questionType === query.questionType);
    }
    if (query.search?.trim()) {
      const term = query.search.trim().toLowerCase();
      items = items.filter(
        (q) =>
          q.promptText.toLowerCase().includes(term) ||
          q.tags.some((t) => t.toLowerCase().includes(term)) ||
          q.explanation.toLowerCase().includes(term),
      );
    }

    const subjectsMap = new Map(arenaStore.data.subjects.map((s) => [s.id, s]));
    const usageCount = new Map<string, number>();
    for (const c of arenaStore.data.competitions) {
      for (const r of c.rounds) {
        for (const snap of r.questions) {
          if (snap.sourceQuestionId) {
            usageCount.set(
              snap.sourceQuestionId,
              (usageCount.get(snap.sourceQuestionId) ?? 0) + 1,
            );
          }
        }
      }
    }

    return {
      questions: items.map((q) => ({
        ...q,
        subject: subjectsMap.get(q.subjectId) ?? null,
        usedInCompetitionsCount: usageCount.get(q.id) ?? 0,
      })),
    };
  });

  app.get('/api/questions/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const question = arenaStore.data.questions.find((q) => q.id === id);
    if (!question) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Question not found' });
    }
    const subject =
      arenaStore.data.subjects.find((s) => s.id === question.subjectId) ?? null;
    return { question: { ...question, subject } };
  });

  app.post('/api/questions', { preHandler: adminOnly }, async (request, reply) => {
    const parsed = createQuestionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const user = request.staffUser!;
    const now = new Date().toISOString();
    const record: QuestionBankRecord = {
      id: crypto.randomUUID(),
      subjectId: parsed.data.subjectId,
      difficulty: parsed.data.difficulty,
      questionType: parsed.data.questionType,
      promptText: parsed.data.promptText,
      mediaUrl: parsed.data.mediaUrl || null,
      explanation: parsed.data.explanation ?? '',
      referenceAnswerText: parsed.data.referenceAnswerText ?? '',
      tags: parsed.data.tags,
      isArchived: false,
      options: parsed.data.options.map((o, idx) => ({
        id: crypto.randomUUID(),
        optionKey: o.optionKey.toUpperCase(),
        optionText: o.optionText,
        mediaUrl: o.mediaUrl || null,
        isCorrect: o.isCorrect,
        orderIndex: idx,
      })),
      createdBy: user.sub,
      createdAt: now,
      updatedAt: now,
    };

    arenaStore.data.questions.unshift(record);
    arenaStore.appendAudit({
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'QUESTION_CREATED',
      entityType: 'question_bank',
      entityId: record.id,
    });

    return reply.code(201).send({ question: record });
  });

  app.patch('/api/questions/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = createQuestionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const existing = arenaStore.data.questions.find((q) => q.id === id);
    if (!existing) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Question not found' });
    }

    // Editing question_bank NEVER mutates any existing CompetitionQuestionSnapshot!
    const before = { promptText: existing.promptText, difficulty: existing.difficulty };
    existing.subjectId = parsed.data.subjectId;
    existing.difficulty = parsed.data.difficulty;
    existing.questionType = parsed.data.questionType;
    existing.promptText = parsed.data.promptText;
    existing.mediaUrl = parsed.data.mediaUrl || null;
    existing.explanation = parsed.data.explanation ?? '';
    existing.referenceAnswerText = parsed.data.referenceAnswerText ?? '';
    existing.tags = parsed.data.tags;
    existing.options = parsed.data.options.map((o, idx) => ({
      id: crypto.randomUUID(),
      optionKey: o.optionKey.toUpperCase(),
      optionText: o.optionText,
      mediaUrl: o.mediaUrl || null,
      isCorrect: o.isCorrect,
      orderIndex: idx,
    }));
    existing.updatedAt = new Date().toISOString();

    const user = request.staffUser!;
    arenaStore.appendAudit({
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'QUESTION_UPDATED',
      entityType: 'question_bank',
      entityId: existing.id,
      beforeState: before,
      afterState: { promptText: existing.promptText, difficulty: existing.difficulty },
    });

    return { question: existing };
  });

  // Bulk CSV/Spreadsheet Question Import (Kahoot/Wayground style — up to 200 questions per batch)
  app.post('/api/questions/import', { preHandler: adminOnly }, async (request, reply) => {
    const body = request.body as { questions?: unknown[] } | null;
    if (!body || !Array.isArray(body.questions) || body.questions.length === 0) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        message: 'At least 1 question is required to import',
      });
    }
    if (body.questions.length > 200) {
      return reply.code(400).send({
        error: 'BATCH_TOO_LARGE',
        message: 'Maximum 200 questions per import batch',
      });
    }

    const user = request.staffUser!;
    const now = new Date().toISOString();
    const created: QuestionBankRecord[] = [];
    const errors: Array<{ row: number; message: string }> = [];

    body.questions.forEach((rawItem, idx) => {
      const parsed = createQuestionSchema.safeParse(rawItem);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        errors.push({
          row: idx + 1,
          message: firstIssue
            ? `${firstIssue.path.join('.') || 'row'}: ${firstIssue.message}`
            : 'Invalid question format',
        });
        return;
      }

      const d = parsed.data;
      const record: QuestionBankRecord = {
        id: crypto.randomUUID(),
        subjectId: d.subjectId,
        difficulty: d.difficulty,
        questionType: d.questionType,
        promptText: d.promptText,
        mediaUrl: d.mediaUrl || null,
        explanation: d.explanation ?? '',
        referenceAnswerText: d.referenceAnswerText ?? '',
        tags: d.tags ?? [],
        isArchived: false,
        options:
          d.questionType === 'MULTIPLE_CHOICE'
            ? d.options.map((o, oIdx) => ({
                id: crypto.randomUUID(),
                optionKey: o.optionKey.toUpperCase(),
                optionText: o.optionText,
                mediaUrl: o.mediaUrl || null,
                isCorrect: o.isCorrect,
                orderIndex: oIdx,
              }))
            : [],
        createdBy: user.sub,
        createdAt: now,
        updatedAt: now,
      };
      created.push(record);
    });

    if (created.length === 0) {
      return reply.code(400).send({
        error: 'NO_VALID_QUESTIONS',
        message: 'No valid questions found in import batch',
        rowErrors: errors,
      });
    }

    // Prepend newest batch so they appear at top of Question Bank & Wizard
    arenaStore.data.questions.unshift(...created);
    arenaStore.appendAudit({
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'QUESTIONS_BULK_IMPORTED',
      entityType: 'question_bank',
      afterState: {
        importedCount: created.length,
        skippedCount: errors.length,
      },
    });

    return reply.code(201).send({
      importedCount: created.length,
      skippedCount: errors.length,
      rowErrors: errors,
      questions: created,
    });
  });

  app.post('/api/questions/bulk', { preHandler: adminOnly }, async (request, reply) => {
    const parsed = bulkQuestionActionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const { questionIds, action, targetSetId, targetCompetitionId, targetRoundId } =
      parsed.data;
    const user = request.staffUser!;

    if (action === 'ARCHIVE' || action === 'UNARCHIVE') {
      let affected = 0;
      for (const q of arenaStore.data.questions) {
        if (questionIds.includes(q.id)) {
          q.isArchived = action === 'ARCHIVE';
          q.updatedAt = new Date().toISOString();
          affected++;
        }
      }
      arenaStore.appendAudit({
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: `QUESTIONS_BULK_${action}`,
        entityType: 'question_bank',
        afterState: { affected, questionIds },
      });
      return { ok: true, affected };
    }

    if (action === 'ADD_TO_SET') {
      const qSet = arenaStore.data.questionSets.find((s) => s.id === targetSetId);
      if (!qSet) {
        return reply.code(404).send({ error: 'NOT_FOUND', message: 'Question Set not found' });
      }
      const existingSet = new Set(qSet.questionIds);
      let added = 0;
      for (const qId of questionIds) {
        if (!existingSet.has(qId) && arenaStore.data.questions.some((q) => q.id === qId)) {
          qSet.questionIds.push(qId);
          existingSet.add(qId);
          added++;
        }
      }
      qSet.updatedAt = new Date().toISOString();
      arenaStore.appendAudit({
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'QUESTION_SET_ITEMS_ADDED',
        entityType: 'question_set',
        entityId: qSet.id,
        afterState: { added, totalItems: qSet.questionIds.length },
      });
      return { ok: true, added, questionSet: qSet };
    }

    if (action === 'ADD_TO_ROUND') {
      const comp = arenaStore.data.competitions.find((c) => c.id === targetCompetitionId);
      if (!comp) {
        return reply.code(404).send({ error: 'NOT_FOUND', message: 'Competition not found' });
      }
      if (comp.status === 'LIVE' || comp.status === 'FINISHED') {
        return reply.code(409).send({
          error: 'COMPETITION_LOCKED',
          message: 'Cannot add questions to a LIVE or FINISHED competition',
        });
      }
      const round = comp.rounds.find((r) => r.id === targetRoundId);
      if (!round) {
        return reply.code(404).send({ error: 'NOT_FOUND', message: 'Round not found' });
      }

      let added = 0;
      for (const qId of questionIds) {
        const src = arenaStore.data.questions.find((q) => q.id === qId && !q.isArchived);
        if (src) {
          const snap = arenaStore.createQuestionSnapshot(
            round.id,
            src,
            round.questions.length,
            'MANUAL',
          );
          round.questions.push(snap);
          added++;
        }
      }
      comp.updatedAt = new Date().toISOString();
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'ROUND_SNAPSHOTS_QUICK_ADDED',
        entityType: 'competition_round',
        entityId: round.id,
        afterState: { added, totalQuestions: round.questions.length },
      });
      return { ok: true, added, round };
    }

    return reply.code(400).send({ error: 'INVALID_ACTION' });
  });

  // ==========================================================================
  // QUESTION SETS (A12)
  // ==========================================================================
  app.get('/api/question-sets', { preHandler: adminOnly }, async () => {
    const qMap = new Map(arenaStore.data.questions.map((q) => [q.id, q]));
    const subjMap = new Map(arenaStore.data.subjects.map((s) => [s.id, s]));

    return {
      questionSets: arenaStore.data.questionSets.map((s) => {
        const resolved = s.questionIds
          .map((id) => qMap.get(id))
          .filter((q): q is QuestionBankRecord => Boolean(q && !q.isArchived));
        return {
          ...s,
          subject: s.subjectId ? subjMap.get(s.subjectId) ?? null : null,
          questionCount: resolved.length,
          questions: resolved,
        };
      }),
    };
  });

  app.post('/api/question-sets', { preHandler: adminOnly }, async (request, reply) => {
    const parsed = createQuestionSetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }
    const user = request.staffUser!;
    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      title: parsed.data.title,
      description: parsed.data.description ?? '',
      subjectId: parsed.data.subjectId ?? null,
      questionIds: Array.from(new Set(parsed.data.questionIds)),
      createdBy: user.sub,
      createdAt: now,
      updatedAt: now,
    };
    arenaStore.data.questionSets.unshift(record);
    arenaStore.appendAudit({
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'QUESTION_SET_CREATED',
      entityType: 'question_set',
      entityId: record.id,
    });
    return reply.code(201).send({ questionSet: record });
  });

  app.patch('/api/question-sets/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateQuestionSetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }
    const qSet = arenaStore.data.questionSets.find((s) => s.id === id);
    if (!qSet) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Question Set not found' });
    }
    Object.assign(qSet, parsed.data, { updatedAt: new Date().toISOString() });
    arenaStore.save();
    return { questionSet: qSet };
  });

  app.delete('/api/question-sets/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const idx = arenaStore.data.questionSets.findIndex((s) => s.id === id);
    if (idx === -1) {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    arenaStore.data.questionSets.splice(idx, 1);
    arenaStore.save();
    return { ok: true };
  });

  // ==========================================================================
  // COMPETITIONS & 5-STEP SETUP WIZARD (A5, A6, A7, A8, A9)
  // ==========================================================================
  app.get('/api/competitions', { preHandler: adminOnly }, async () => {
    const evMap = new Map(arenaStore.data.events.map((e) => [e.id, e]));
    return {
      competitions: arenaStore.data.competitions.map((c) => ({
        ...c,
        joinMode: effectiveJoinMode(c),
        eventTitle: evMap.get(c.eventId)?.title ?? 'Unknown Event',
        readiness: computeReadiness(c),
      })),
    };
  });

  app.get('/api/competitions/:id', { preHandler: adminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const comp = arenaStore.data.competitions.find((c) => c.id === id);
    if (!comp) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Competition not found' });
    }
    const event = arenaStore.data.events.find((e) => e.id === comp.eventId) ?? null;
    const referees = comp.referees.map((r) => {
      const u = arenaStore.getUserById(r.userId);
      return {
        ...r,
        fullName: u?.fullName ?? 'Unknown',
        email: u?.email ?? '',
      };
    });
    return {
      competition: {
        ...comp,
        joinMode: effectiveJoinMode(comp),
        event,
        referees,
        readiness: computeReadiness(comp),
      },
    };
  });

  app.post('/api/competitions', { preHandler: adminOnly }, async (request, reply) => {
    const parsed = createCompetitionWizardSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const input = parsed.data;
    const eventExists = arenaStore.data.events.some((e) => e.id === input.eventId);
    if (!eventExists) {
      return reply.code(404).send({
        error: 'EVENT_NOT_FOUND',
        message: 'Selected event does not exist',
      });
    }

    let code = input.code ?? generateJoinCode();
    while (arenaStore.data.competitions.some((c) => c.code === code)) {
      code = generateJoinCode();
    }

    const compId = crypto.randomUUID();
    const now = new Date().toISOString();
    const user = request.staffUser!;

    const builtRounds: CompetitionRoundRecord[] = [];
    for (let rIdx = 0; rIdx < input.rounds.length; rIdx++) {
      const rIn = input.rounds[rIdx]!;
      const roundId = crypto.randomUUID();
      const snapshots: CompetitionQuestionSnapshot[] = [];
      const usedSourceIds = new Set<string>();

      // 1) Manual / explicitly selected questions (with per-question overrides)
      for (const item of rIn.selectedQuestions) {
        const src = arenaStore.data.questions.find(
          (q) => q.id === item.sourceQuestionId && !q.isArchived,
        );
        if (!src || usedSourceIds.has(src.id)) continue;
        usedSourceIds.add(src.id);
        snapshots.push(
          arenaStore.createQuestionSnapshot(
            roundId,
            src,
            snapshots.length,
            item.selectionMode,
            {
              timeLimitSecOverride: item.timeLimitSecOverride,
              correctPointsOverride: item.correctPointsOverride,
              wrongPointsOverride: item.wrongPointsOverride,
              unansweredPointsOverride: item.unansweredPointsOverride,
              bonusPointsOverride: item.bonusPointsOverride,
            },
          ),
        );
      }

      // 2) Question Sets
      for (const setId of rIn.questionSetIds) {
        const qSet = arenaStore.data.questionSets.find((s) => s.id === setId);
        if (!qSet) continue;
        for (const qId of qSet.questionIds) {
          const src = arenaStore.data.questions.find(
            (q) => q.id === qId && !q.isArchived,
          );
          if (!src || usedSourceIds.has(src.id)) continue;
          usedSourceIds.add(src.id);
          snapshots.push(
            arenaStore.createQuestionSnapshot(roundId, src, snapshots.length, 'SET'),
          );
        }
      }

      // 3) Random selection rule
      if (rIn.randomRule && rIn.randomRule.count > 0) {
        const rule = rIn.randomRule;
        const pool = arenaStore.data.questions.filter((q) => {
          if (q.isArchived || usedSourceIds.has(q.id)) return false;
          if (rule.subjectId && q.subjectId !== rule.subjectId) return false;
          if (rule.difficulty && q.difficulty !== rule.difficulty) return false;
          if (rule.questionType && q.questionType !== rule.questionType) return false;
          return true;
        });

        if (pool.length < rule.count) {
          return reply.code(400).send({
            error: 'INSUFFICIENT_QUESTION_POOL',
            message: `Round "${rIn.title}" requested ${rule.count} random questions, but only ${pool.length} matching questions are available.`,
          });
        }

        const chosen = shuffle(pool).slice(0, rule.count);
        for (const src of chosen) {
          usedSourceIds.add(src.id);
          snapshots.push(
            arenaStore.createQuestionSnapshot(roundId, src, snapshots.length, 'RANDOM'),
          );
        }
      }

      builtRounds.push({
        id: roundId,
        competitionId: compId,
        orderIndex: rIdx,
        title: rIn.title,
        format: rIn.format,
        mobileOptionDisplayMode: rIn.mobileOptionDisplayMode,
        defaultTimeLimitSec: rIn.defaultTimeLimitSec,
        usePerQuestionTimer: rIn.usePerQuestionTimer,
        defaultCorrectPoints: rIn.defaultCorrectPoints,
        defaultWrongPoints: rIn.defaultWrongPoints,
        defaultUnansweredPoints: rIn.defaultUnansweredPoints,
        defaultBonusPoints: rIn.defaultBonusPoints,
        status: 'PENDING',
        questions: snapshots,
      });
    }

    const competition: CompetitionRecord = {
      id: compId,
      eventId: input.eventId,
      title: input.title,
      code,
      joinMode: input.joinMode,
      status: input.status,
      hostDisconnectPolicy: input.hostDisconnectPolicy,
      rankingConfig: input.rankingConfig,
      startedAt: null,
      finishedAt: null,
      createdBy: user.sub,
      createdAt: now,
      updatedAt: now,
      rounds: builtRounds,
      teams: [],
      referees: [],
      liveState: {
        competitionId: compId,
        currentRoundId: builtRounds[0]?.id ?? null,
        currentQuestionId: null,
        activeMobileOptionDisplayMode: null,
        phase: 'WAITING',
        isPaused: false,
        updatedAt: now,
      },
    };

    arenaStore.data.competitions.unshift(competition);
    arenaStore.appendAudit({
      competitionId: competition.id,
      actorUserId: user.sub,
      actorName: user.fullName,
      actorRole: primaryRoleOf(user.roles),
      action: 'COMPETITION_CREATED',
      entityType: 'competition',
      entityId: competition.id,
      afterState: {
        title: competition.title,
        code: competition.code,
        rounds: competition.rounds.map((r) => ({
          title: r.title,
          format: r.format,
          mobileOptionDisplayMode: r.mobileOptionDisplayMode,
          questionSnapshots: r.questions.length,
        })),
      },
    });

    return reply.code(201).send({
      competition: {
        ...competition,
        readiness: computeReadiness(competition),
      },
    });
  });

  app.patch(
    '/api/competitions/:id/status',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = updateCompetitionStatusSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }
      const before = comp.status;
      comp.status = parsed.data.status;
      comp.updatedAt = new Date().toISOString();

      const user = request.staffUser!;
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'COMPETITION_STATUS_UPDATED',
        entityType: 'competition',
        entityId: comp.id,
        beforeState: { status: before },
        afterState: { status: comp.status },
      });

      return { competition: comp };
    },
  );

  app.patch(
    '/api/competitions/:id/join-mode',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = updateCompetitionJoinModeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }
      const before = effectiveJoinMode(comp);
      comp.joinMode = parsed.data.joinMode;
      comp.updatedAt = new Date().toISOString();

      const user = request.staffUser!;
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'COMPETITION_JOIN_MODE_UPDATED',
        entityType: 'competition',
        entityId: comp.id,
        beforeState: { joinMode: before },
        afterState: { joinMode: comp.joinMode },
      });

      return {
        competition: {
          ...comp,
          joinMode: effectiveJoinMode(comp),
          readiness: computeReadiness(comp),
        },
      };
    },
  );

  // Update Round Config (INCLUDING Confirmed Q1.2 + Q5.5 Admin-only mobileOptionDisplayMode)
  app.patch(
    '/api/competitions/:id/rounds/:roundId',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id, roundId } = request.params as { id: string; roundId: string };
      const parsed = updateRoundConfigSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }

      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });
      const round = comp.rounds.find((r) => r.id === roundId);
      if (!round) return reply.code(404).send({ error: 'ROUND_NOT_FOUND' });

      const before = {
        mobileOptionDisplayMode: round.mobileOptionDisplayMode,
        defaultTimeLimitSec: round.defaultTimeLimitSec,
        defaultCorrectPoints: round.defaultCorrectPoints,
      };

      const isActiveQuestionInRound =
        (comp.status === 'LIVE' || comp.status === 'PAUSED') &&
        comp.liveState.currentRoundId === round.id &&
        comp.liveState.currentQuestionId !== null;

      Object.assign(round, parsed.data);
      comp.updatedAt = new Date().toISOString();

      // Notice: liveState.activeMobileOptionDisplayMode is intentionally NOT modified
      // so the active question is completely insulated from mid-competition edits!
      const user = request.staffUser!;
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'ROUND_CONFIG_UPDATED',
        entityType: 'competition_round',
        entityId: round.id,
        beforeState: before,
        afterState: parsed.data,
      });

      return {
        round,
        appliesFromNextQuestion: isActiveQuestionInRound,
      };
    },
  );

  // Per-Question Score & Time Override (NO per-question mobile option override!)
  app.patch(
    '/api/competitions/:id/rounds/:roundId/questions/:questionId',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id, roundId, questionId } = request.params as {
        id: string;
        roundId: string;
        questionId: string;
      };
      const parsed = updateCompetitionQuestionOverrideSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      const round = comp?.rounds.find((r) => r.id === roundId);
      const question = round?.questions.find((q) => q.id === questionId);
      if (!comp || !round || !question) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }

      Object.assign(question, parsed.data);
      comp.updatedAt = new Date().toISOString();
      arenaStore.save();
      return { question };
    },
  );

  // ==========================================================================
  // TEAMS & QR CODES (A13)
  // ==========================================================================
  app.post(
    '/api/competitions/:id/teams',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = createTeamSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });

      if (comp.teams.some((t) => t.teamCode === parsed.data.teamCode)) {
        return reply.code(409).send({
          error: 'DUPLICATE_TEAM_CODE',
          message: `Team code "${parsed.data.teamCode}" already exists in this competition`,
        });
      }

      const team = {
        id: crypto.randomUUID(),
        competitionId: comp.id,
        teamCode: parsed.data.teamCode,
        teamName: parsed.data.teamName,
        institution: parsed.data.institution ?? '',
        joinPin: parsed.data.joinPin ?? generatePin(),
        isLocked: false,
        violationCount: 0,
        cachedTotalScore: 0,
        status: 'REGISTERED' as const,
        createdAt: new Date().toISOString(),
      };
      comp.teams.push(team);
      comp.updatedAt = new Date().toISOString();

      const user = request.staffUser!;
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'TEAM_REGISTERED',
        entityType: 'competition_team',
        entityId: team.id,
        afterState: { teamCode: team.teamCode, teamName: team.teamName },
      });

      return reply.code(201).send({ team });
    },
  );

  app.post(
    '/api/competitions/:id/teams/:teamId/reset-pin',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id, teamId } = request.params as { id: string; teamId: string };
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      const team = comp?.teams.find((t) => t.id === teamId);
      if (!comp || !team) return reply.code(404).send({ error: 'NOT_FOUND' });

      team.joinPin = generatePin();
      comp.updatedAt = new Date().toISOString();
      const user = request.staffUser!;
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: user.sub,
        actorName: user.fullName,
        actorRole: primaryRoleOf(user.roles),
        action: 'TEAM_PIN_RESET',
        entityType: 'competition_team',
        entityId: team.id,
      });

      return { team };
    },
  );

  app.delete(
    '/api/competitions/:id/teams/:teamId',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id, teamId } = request.params as { id: string; teamId: string };
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });
      const idx = comp.teams.findIndex((t) => t.id === teamId);
      if (idx === -1) return reply.code(404).send({ error: 'TEAM_NOT_FOUND' });
      comp.teams.splice(idx, 1);
      arenaStore.save();
      return { ok: true };
    },
  );

  // ==========================================================================
  // REFEREE ASSIGNMENT (A14) & REFEREE DASHBOARD FEED (R1)
  // ==========================================================================
  app.get('/api/referees/available', { preHandler: adminOnly }, async () => {
    const referees = arenaStore.data.users
      .filter((u) => u.isActive && u.roles.includes('REFEREE'))
      .map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        roles: u.roles,
      }));
    return { referees };
  });

  app.post(
    '/api/competitions/:id/referees',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const parsed = assignRefereeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });

      const targetUser = arenaStore.getUserById(parsed.data.userId);
      if (!targetUser || !targetUser.roles.includes('REFEREE')) {
        return reply.code(400).send({
          error: 'INVALID_REFEREE',
          message: 'Target user does not hold the REFEREE role',
        });
      }

      const existing = comp.referees.find((r) => r.userId === targetUser.id);
      if (existing) {
        existing.canAdjustScore = parsed.data.canAdjustScore;
        existing.canUnlockTeam = parsed.data.canUnlockTeam;
      } else {
        comp.referees.push({
          id: crypto.randomUUID(),
          competitionId: comp.id,
          userId: targetUser.id,
          canAdjustScore: parsed.data.canAdjustScore,
          canUnlockTeam: parsed.data.canUnlockTeam,
          assignedBy: request.staffUser!.sub,
          createdAt: new Date().toISOString(),
        });
      }

      const actor = request.staffUser!;
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: actor.sub,
        actorName: actor.fullName,
        actorRole: primaryRoleOf(actor.roles),
        action: 'REFEREE_ASSIGNED',
        entityType: 'competition_referee',
        entityId: targetUser.id,
        afterState: parsed.data,
      });

      return reply.code(201).send({ ok: true });
    },
  );

  app.delete(
    '/api/competitions/:id/referees/:userId',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { id, userId } = request.params as { id: string; userId: string };
      const comp = arenaStore.data.competitions.find((c) => c.id === id);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });
      comp.referees = comp.referees.filter((r) => r.userId !== userId);
      arenaStore.save();
      return { ok: true };
    },
  );

  app.get('/api/referee/competitions', { preHandler: staffAny }, async (request) => {
    const user = request.staffUser!;
    const isSuperOrAdmin =
      user.roles.includes('SUPER_ADMIN') || user.roles.includes('ADMIN');
    const items = arenaStore.data.competitions.filter(
      (c) => isSuperOrAdmin || c.referees.some((r) => r.userId === user.sub),
    );
    return {
      competitions: items.map((c) => ({
        id: c.id,
        title: c.title,
        code: c.code,
        status: c.status,
        readiness: computeReadiness(c),
      })),
    };
  });

  // ==========================================================================
  // USER MANAGEMENT (A15 — SUPER_ADMIN ONLY)
  // ==========================================================================
  app.get('/api/users', { preHandler: superAdminOnly }, async () => {
    return {
      users: arenaStore.data.users.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        roles: u.roles,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
      })),
    };
  });

  app.post('/api/users', { preHandler: superAdminOnly }, async (request, reply) => {
    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }
    if (arenaStore.getUserByEmail(parsed.data.email)) {
      return reply.code(409).send({
        error: 'EMAIL_EXISTS',
        message: 'A user with this email already exists',
      });
    }

    const now = new Date().toISOString();
    const newUser = {
      id: crypto.randomUUID(),
      email: parsed.data.email.toLowerCase(),
      passwordHash: hashPassword(parsed.data.password),
      fullName: parsed.data.fullName,
      roles: Array.from(new Set(parsed.data.roles)),
      isActive: true,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    arenaStore.data.users.push(newUser);
    const actor = request.staffUser!;
    arenaStore.appendAudit({
      actorUserId: actor.sub,
      actorName: actor.fullName,
      actorRole: primaryRoleOf(actor.roles),
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: newUser.id,
      afterState: { email: newUser.email, roles: newUser.roles },
    });

    return reply.code(201).send({
      user: {
        id: newUser.id,
        email: newUser.email,
        fullName: newUser.fullName,
        roles: newUser.roles,
        isActive: newUser.isActive,
      },
    });
  });

  app.patch('/api/users/:id', { preHandler: superAdminOnly }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }
    const target = arenaStore.getUserById(id);
    if (!target) return reply.code(404).send({ error: 'NOT_FOUND' });

    if (parsed.data.fullName !== undefined) target.fullName = parsed.data.fullName;
    if (parsed.data.isActive !== undefined) target.isActive = parsed.data.isActive;
    if (parsed.data.roles !== undefined) target.roles = Array.from(new Set(parsed.data.roles));
    target.updatedAt = new Date().toISOString();

    const actor = request.staffUser!;
    arenaStore.appendAudit({
      actorUserId: actor.sub,
      actorName: actor.fullName,
      actorRole: primaryRoleOf(actor.roles),
      action: 'USER_UPDATED',
      entityType: 'user',
      entityId: target.id,
      afterState: parsed.data,
    });

    return {
      user: {
        id: target.id,
        email: target.email,
        fullName: target.fullName,
        roles: target.roles,
        isActive: target.isActive,
      },
    };
  });

  // ==========================================================================
  // AUDIT LOGS (A18) & SYSTEM SETTINGS (A19)
  // ==========================================================================
  app.get('/api/audit-logs', { preHandler: adminOnly }, async (request) => {
    const query = request.query as { action?: string; competitionId?: string };
    let items = arenaStore.data.auditLogs;
    if (query.action && query.action !== 'ALL') {
      items = items.filter((l) => l.action === query.action);
    }
    if (query.competitionId) {
      items = items.filter((l) => l.competitionId === query.competitionId);
    }
    return { auditLogs: items.slice(0, 200) };
  });

  app.get('/api/settings', { preHandler: adminOnly }, async () => {
    return { settings: arenaStore.data.settings };
  });

  app.patch('/api/settings', { preHandler: superAdminOnly }, async (request, reply) => {
    const parsed = updateSystemSettingsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }
    const before = { ...arenaStore.data.settings };
    arenaStore.data.settings = {
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    const actor = request.staffUser!;
    arenaStore.appendAudit({
      actorUserId: actor.sub,
      actorName: actor.fullName,
      actorRole: primaryRoleOf(actor.roles),
      action: 'SETTINGS_UPDATED',
      entityType: 'system_settings',
      beforeState: before,
      afterState: arenaStore.data.settings,
    });
    return { settings: arenaStore.data.settings };
  });

  // ==========================================================================
  // M5: RESULTS (A16) & SCORE REPORTS + CSV EXPORT (A17)
  // ==========================================================================
  app.get(
    '/api/competitions/:competitionId/results',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      const comp = arenaStore.data.competitions.find((c) => c.id === competitionId);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });
      return liveEngine.buildCompetitionResults(comp);
    },
  );

  app.get(
    '/api/competitions/:competitionId/results/csv',
    { preHandler: adminOnly },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      const comp = arenaStore.data.competitions.find((c) => c.id === competitionId);
      if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });

      const results = liveEngine.buildCompetitionResults(comp);
      const esc = (v: unknown) => {
        const str = v == null ? '' : String(v);
        if (/[",\r\n]/.test(str)) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const headers = [
        'Rank',
        'Team Code',
        'Team Name',
        'Institution',
        'Total Score',
        ...results.rounds.map((r) => `R${r.orderIndex + 1}: ${r.title}`),
        'Correct',
        'Wrong',
        'Unanswered',
        'Avg Response (ms)',
        'Manual Adjustment',
      ];

      const lines = [headers.map(esc).join(',')];
      for (const row of results.rankings) {
        lines.push(
          [
            row.rank,
            row.teamCode,
            row.teamName,
            row.institution,
            row.totalScore,
            ...results.rounds.map((r) => row.roundScores[r.id] ?? 0),
            row.correctCount,
            row.wrongCount,
            row.unansweredCount,
            row.avgResponseTimeMs ?? '',
            row.manualAdjustmentDelta,
          ]
            .map(esc)
            .join(','),
        );
      }

      const csv = '\uFEFF' + lines.join('\r\n');
      const safeCode = comp.code.replace(/[^A-Z0-9_-]/gi, '');
      return reply
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header(
          'Content-Disposition',
          `attachment; filename="quiz-arena-${safeCode}-results.csv"`,
        )
        .send(csv);
    },
  );

  app.get('/api/reports/scores', { preHandler: adminOnly }, async () => {
    const reports = arenaStore.data.competitions.map((comp) => {
      const res = liveEngine.buildCompetitionResults(comp);
      const leader = res.rankings[0] ?? null;
      return {
        competitionId: comp.id,
        title: comp.title,
        code: comp.code,
        eventTitle: res.competition.eventTitle,
        status: comp.status,
        roundCount: comp.rounds.length,
        teamCount: comp.teams.length,
        manualAdjustmentCount: res.manualAdjustments.length,
        telemetryCounts: res.telemetryCounts,
        leader: leader
          ? {
              teamCode: leader.teamCode,
              teamName: leader.teamName,
              totalScore: leader.totalScore,
            }
          : null,
        startedAt: comp.startedAt,
        finishedAt: comp.finishedAt,
        updatedAt: comp.updatedAt,
      };
    });
    return { reports };
  });
}
