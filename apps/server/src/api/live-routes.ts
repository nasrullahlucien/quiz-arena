import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  manualScoreAdjustmentSchema,
  refereeJudgeBuzzerSchema,
} from '@quiz-arena/shared';
import { primaryRoleOf, requireRoles } from '../auth/rbac.js';
import { liveEngine } from '../domain/live-engine.js';

const displayQuestionSchema = z.object({
  roundId: z.string().min(1),
  questionId: z.string().min(1),
});

const pauseSchema = z.object({
  reason: z.string().trim().max(300).optional().default('Paused by Referee'),
});

export async function registerLiveRoutes(app: FastifyInstance) {
  const staffGuard = [requireRoles(['SUPER_ADMIN', 'ADMIN', 'REFEREE'])];

  function assertRefereeAccess(
    request: FastifyRequest,
    reply: FastifyReply,
    competitionId: string,
  ): boolean {
    const user = request.staffUser!;
    const comp = liveEngine.getCompetition(competitionId);
    if (!comp) {
      reply.code(404).send({ error: 'NOT_FOUND', message: 'Competition not found' });
      return false;
    }
    const isAdmin =
      user.roles.includes('SUPER_ADMIN') || user.roles.includes('ADMIN');
    const isAssignedRef = comp.referees.some((r) => r.userId === user.sub);
    if (!isAdmin && !isAssignedRef) {
      reply.code(403).send({
        error: 'FORBIDDEN',
        message: 'You are not assigned as a referee for this competition',
      });
      return false;
    }
    return true;
  }

  function actorOf(request: FastifyRequest) {
    const u = request.staffUser!;
    return {
      userId: u.sub,
      fullName: u.fullName,
      role: primaryRoleOf(u.roles),
    };
  }

  // Referee full state hydration
  app.get(
    '/api/live/:competitionId/referee-state',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      const comp = liveEngine.getCompetition(competitionId)!;
      return liveEngine.buildRefereeState(comp);
    },
  );

  // Host Audience-Only state hydration (NO answer key before ANSWER_REVEALED!)
  app.get(
    '/api/live/:competitionId/host-state',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      const comp = liveEngine.getCompetition(competitionId)!;
      return liveEngine.buildHostState(comp);
    },
  );

  app.post(
    '/api/live/:competitionId/start',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.startCompetition(competitionId, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/display-question',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      const parsed = displayQuestionSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
      }
      return liveEngine.displayQuestion(
        competitionId,
        parsed.data.roundId,
        parsed.data.questionId,
        actorOf(request),
      );
    },
  );

  app.post(
    '/api/live/:competitionId/start-timer',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      try {
        return liveEngine.startTimer(competitionId, actorOf(request));
      } catch (err) {
        return reply.code(409).send({
          error: (err as Error).message,
          message: 'Display a Simultaneous Quiz question before starting the timer',
        });
      }
    },
  );

  app.post(
    '/api/live/:competitionId/finish-timer',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.finishTimer(competitionId, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/reveal-answer',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.revealAnswer(competitionId, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/leaderboard',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.showLeaderboard(competitionId, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/pause',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      const parsed = pauseSchema.safeParse(request.body ?? {});
      const reason = parsed.success ? parsed.data.reason : 'Paused by Referee';
      return liveEngine.pauseCompetition(competitionId, reason, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/resume',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.resumeCompetition(competitionId, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/finish',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.finishCompetition(competitionId, actorOf(request));
    },
  );

  // ==========================================================================
  // ROUND 2: BUZZER BATTLE (VERBAL ONLY) & MANUAL SCORE ADJUSTMENT
  // ==========================================================================

  app.post(
    '/api/live/:competitionId/buzzer/open',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      try {
        return liveEngine.openBuzzer(competitionId, actorOf(request), false);
      } catch (err) {
        return reply.code(409).send({ error: (err as Error).message });
      }
    },
  );

  app.post(
    '/api/live/:competitionId/buzzer/reopen',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      try {
        return liveEngine.openBuzzer(competitionId, actorOf(request), true);
      } catch (err) {
        return reply.code(409).send({ error: (err as Error).message });
      }
    },
  );

  app.post(
    '/api/live/:competitionId/buzzer/close',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      return liveEngine.closeBuzzer(competitionId, actorOf(request));
    },
  );

  app.post(
    '/api/live/:competitionId/buzzer/judge',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;
      const parsed = refereeJudgeBuzzerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }
      try {
        return liveEngine.judgeBuzzer(competitionId, parsed.data, actorOf(request));
      } catch (err) {
        const msg = (err as Error).message;
        return reply.code(msg === 'ALREADY_JUDGED' ? 409 : 400).send({ error: msg });
      }
    },
  );

  app.post(
    '/api/live/:competitionId/score-adjust',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId } = request.params as { competitionId: string };
      if (!assertRefereeAccess(request, reply, competitionId)) return;

      const user = request.staffUser!;
      const comp = liveEngine.getCompetition(competitionId)!;
      const isAdmin =
        user.roles.includes('SUPER_ADMIN') || user.roles.includes('ADMIN');
      const refAssignment = comp.referees.find((r) => r.userId === user.sub);
      if (!isAdmin && !refAssignment?.canAdjustScore) {
        return reply.code(403).send({
          error: 'FORBIDDEN',
          message: 'You do not have permission to manually adjust scores in this competition',
        });
      }

      const parsed = manualScoreAdjustmentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }

      try {
        return liveEngine.adjustTeamScore(competitionId, parsed.data, actorOf(request));
      } catch (err) {
        return reply.code(400).send({ error: (err as Error).message });
      }
    },
  );

  // ==========================================================================
  // M5: TEAM LOCK / UNLOCK MANAGEMENT (MANDATORY REASON + AUDIT LOG)
  // ==========================================================================

  const teamLockReasonSchema = z.object({
    reason: z.string().trim().min(3, 'Reason is required (min 3 characters)').max(500),
  });

  app.post(
    '/api/live/:competitionId/teams/:teamId/lock',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId, teamId } = request.params as {
        competitionId: string;
        teamId: string;
      };
      if (!assertRefereeAccess(request, reply, competitionId)) return;

      const parsed = teamLockReasonSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }

      try {
        return liveEngine.lockTeam(
          competitionId,
          teamId,
          parsed.data.reason,
          actorOf(request),
        );
      } catch (err) {
        return reply.code(400).send({ error: (err as Error).message });
      }
    },
  );

  app.post(
    '/api/live/:competitionId/teams/:teamId/unlock',
    { preHandler: staffGuard },
    async (request, reply) => {
      const { competitionId, teamId } = request.params as {
        competitionId: string;
        teamId: string;
      };
      if (!assertRefereeAccess(request, reply, competitionId)) return;

      const user = request.staffUser!;
      const comp = liveEngine.getCompetition(competitionId)!;
      const isAdmin =
        user.roles.includes('SUPER_ADMIN') || user.roles.includes('ADMIN');
      const refAssignment = comp.referees.find((r) => r.userId === user.sub);
      if (!isAdmin && !refAssignment?.canUnlockTeam) {
        return reply.code(403).send({
          error: 'FORBIDDEN',
          message: 'You do not have permission to unlock teams in this competition',
        });
      }

      const parsed = teamLockReasonSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          issues: parsed.error.flatten(),
        });
      }

      try {
        return liveEngine.unlockTeam(
          competitionId,
          teamId,
          parsed.data.reason,
          actorOf(request),
        );
      } catch (err) {
        return reply.code(400).send({ error: (err as Error).message });
      }
    },
  );
}
