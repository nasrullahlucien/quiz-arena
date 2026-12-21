import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { arenaStore } from '../infrastructure/store/local-store.js';
import { liveEngine } from '../domain/live-engine.js';

const joinTeamSchema = z.object({
  competitionCode: z.string().trim().min(4).max(12),
  teamCode: z.string().trim().min(1).max(16).optional(),
  joinPin: z.string().trim().min(4).max(12).optional(),
  teamName: z.string().trim().min(1).max(120).optional(),
  institution: z.string().trim().max(160).optional().default(''),
  existingSessionToken: z.string().optional(),
});

function nextOpenTeamCode(existingCodes: Set<string>): string {
  let n = existingCodes.size + 1;
  while (true) {
    const candidate = `P${String(n).padStart(2, '0')}`;
    if (!existingCodes.has(candidate)) return candidate;
    n += 1;
  }
}

export async function registerPlayerRoutes(app: FastifyInstance) {
  // Public lookup by Join Code (ZERO secrets, PINs, or questions returned!)
  app.get('/api/play/lookup', async (request, reply) => {
    const query = request.query as { code?: string };
    const code = query.code?.trim().toUpperCase();
    if (!code) {
      return reply.code(400).send({
        error: 'MISSING_CODE',
        message: 'Competition code is required',
      });
    }

    const comp = arenaStore.data.competitions.find((c) => c.code === code);
    if (!comp) {
      return reply.code(404).send({
        error: 'COMPETITION_NOT_FOUND',
        message: `No competition found with code "${code}"`,
      });
    }

    const event = arenaStore.data.events.find((e) => e.id === comp.eventId);
    const joinMode =
      comp.joinMode ?? (comp.teams.length === 0 ? 'OPEN' : 'PRE_REGISTERED');

    return {
      competition: {
        id: comp.id,
        title: comp.title,
        code: comp.code,
        status: comp.status,
        eventTitle: event?.title ?? '',
        joinMode,
      },
      teams: comp.teams.map((t) => ({
        id: t.id,
        teamCode: t.teamCode,
        teamName: t.teamName,
        institution: t.institution,
      })),
    };
  });

  // Verify Team & Create/Resume Team Session (supports OPEN self-join and PRE_REGISTERED + PIN)
  app.post('/api/play/join', async (request, reply) => {
    const parsed = joinTeamSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'VALIDATION_ERROR',
        issues: parsed.error.flatten(),
      });
    }

    const code = parsed.data.competitionCode.toUpperCase();
    const comp = arenaStore.data.competitions.find((c) => c.code === code);
    if (!comp) {
      return reply.code(404).send({
        error: 'COMPETITION_NOT_FOUND',
        message: 'Invalid competition code',
      });
    }

    const joinMode =
      comp.joinMode ?? (comp.teams.length === 0 ? 'OPEN' : 'PRE_REGISTERED');
    const now = new Date().toISOString();

    let team = undefined;
    let session = undefined;

    if (joinMode === 'OPEN') {
      comp.joinMode = 'OPEN';
      const requestedName = parsed.data.teamName?.trim();
      const requestedInstitution = parsed.data.institution?.trim() ?? '';

      if (!requestedName) {
        return reply.code(400).send({
          error: 'TEAM_NAME_REQUIRED',
          message: 'Please enter your name or team name',
        });
      }

      // Check if resuming an existing active session on this device with the same name
      const existingSession = parsed.data.existingSessionToken
        ? arenaStore.teamSessions.find(
            (s) =>
              s.sessionToken === parsed.data.existingSessionToken &&
              s.competitionId === comp.id &&
              s.isActive,
          )
        : undefined;

      const existingTeam = existingSession
        ? comp.teams.find((t) => t.id === existingSession.teamId)
        : undefined;

      if (
        existingSession &&
        existingTeam &&
        existingTeam.teamName.trim().toLowerCase() === requestedName.toLowerCase()
      ) {
        team = existingTeam;
        if (requestedInstitution) {
          team.institution = requestedInstitution;
        }
        session = existingSession;
        session.lastSeenAt = now;
        liveEngine.logSessionEvent({
          competitionId: comp.id,
          teamId: team.id,
          eventType: 'SESSION_RESUMED',
          sessionId: session.id,
        });
      } else {
        const duplicate = comp.teams.find(
          (t) =>
            t.teamName.trim().toLowerCase() === requestedName.toLowerCase(),
        );
        if (duplicate) {
          return reply.code(409).send({
            error: 'TEAM_NAME_TAKEN',
            message: `ชื่อ "${requestedName}" ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น (Name already taken)`,
          });
        }

        const existingCodes = new Set(comp.teams.map((t) => t.teamCode));
        const generatedCode = nextOpenTeamCode(existingCodes);
        team = {
          id: crypto.randomUUID(),
          competitionId: comp.id,
          teamCode: generatedCode,
          teamName: requestedName,
          institution: requestedInstitution,
          joinPin: String(crypto.randomInt(1000, 9999)),
          isLocked: false,
          violationCount: 0,
          cachedTotalScore: 0,
          status: 'ACTIVE' as const,
          createdAt: now,
        };
        comp.teams.push(team);

        session = {
          id: crypto.randomUUID(),
          competitionId: comp.id,
          teamId: team.id,
          sessionToken: crypto.randomBytes(24).toString('hex'),
          socketId: null,
          isActive: true,
          isOnline: false,
          connectedAt: now,
          lastSeenAt: now,
          disconnectedAt: null,
        };
        arenaStore.teamSessions.push(session);
        liveEngine.logSessionEvent({
          competitionId: comp.id,
          teamId: team.id,
          eventType: 'SESSION_CREATED',
          sessionId: session.id,
          metadata: { joinMode: 'OPEN' },
        });
      }

      arenaStore.save();
      liveEngine.broadcastStateSync(comp);
    } else {
      const teamCode = parsed.data.teamCode?.toUpperCase();
      const joinPin = parsed.data.joinPin;
      if (!teamCode || !joinPin) {
        return reply.code(400).send({
          error: 'VALIDATION_ERROR',
          message: 'Team code and 4-digit PIN are required',
        });
      }

      team = comp.teams.find((t) => t.teamCode === teamCode);
      if (!team || team.joinPin !== joinPin) {
        return reply.code(401).send({
          error: 'INVALID_TEAM_CREDENTIALS',
          message: 'Invalid team code or PIN',
        });
      }

      // Resume existing session if matching token (never creates duplicate team!)
      session = parsed.data.existingSessionToken
        ? arenaStore.teamSessions.find(
            (s) =>
              s.sessionToken === parsed.data.existingSessionToken &&
              s.teamId === team!.id &&
              s.isActive,
          )
        : undefined;

      if (!session) {
        // Check if an online active session already exists for this team (log DUPLICATE_SESSION_ATTEMPT)
        const activeOnline = arenaStore.teamSessions.find(
          (s) => s.teamId === team!.id && s.isActive && s.isOnline,
        );
        if (activeOnline) {
          liveEngine.logSessionEvent({
            competitionId: comp.id,
            teamId: team.id,
            eventType: 'DUPLICATE_SESSION_ATTEMPT',
            sessionId: activeOnline.id,
            metadata: { note: 'Team attempted fresh join while an active online session exists' },
          });
        }

        // Deactivate any prior inactive/stale session for this team on fresh verified join
        for (const s of arenaStore.teamSessions) {
          if (s.teamId === team.id && s.isActive && !s.isOnline) {
            s.isActive = false;
          }
        }

        session = {
          id: crypto.randomUUID(),
          competitionId: comp.id,
          teamId: team.id,
          sessionToken: crypto.randomBytes(24).toString('hex'),
          socketId: null,
          isActive: true,
          isOnline: false,
          connectedAt: now,
          lastSeenAt: now,
          disconnectedAt: null,
        };
        arenaStore.teamSessions.push(session);
        liveEngine.logSessionEvent({
          competitionId: comp.id,
          teamId: team.id,
          eventType: 'SESSION_CREATED',
          sessionId: session.id,
        });
      } else {
        session.lastSeenAt = now;
        liveEngine.logSessionEvent({
          competitionId: comp.id,
          teamId: team.id,
          eventType: 'SESSION_RESUMED',
          sessionId: session.id,
        });
      }

      if (team.status === 'REGISTERED') {
        team.status = 'ACTIVE';
      }
      arenaStore.save();
    }

    return {
      sessionToken: session.sessionToken,
      competitionId: comp.id,
      team: {
        id: team.id,
        teamCode: team.teamCode,
        teamName: team.teamName,
        institution: team.institution,
      },
      initialState: liveEngine.buildPlayerState(comp, team.id),
    };
  });

  // Hydrate player state by token
  app.get('/api/play/state/:competitionId', async (request, reply) => {
    const { competitionId } = request.params as { competitionId: string };
    const token = request.headers['x-team-session'] as string | undefined;
    if (!token) {
      return reply.code(401).send({ error: 'MISSING_TEAM_SESSION' });
    }
    const session = arenaStore.teamSessions.find(
      (s) =>
        s.sessionToken === token &&
        s.competitionId === competitionId &&
        s.isActive,
    );
    if (!session) {
      return reply.code(401).send({ error: 'INVALID_TEAM_SESSION' });
    }
    const comp = liveEngine.getCompetition(competitionId);
    if (!comp) return reply.code(404).send({ error: 'NOT_FOUND' });

    return liveEngine.buildPlayerState(comp, session.teamId);
  });
}
