import type { Server as SocketIOServer } from 'socket.io';
import {
  CLIENT_COMMANDS,
  SERVER_EVENTS,
  playerBuzzSchema,
  playerFocusEventSchema,
  playerSubmitAnswerSchema,
  socketRooms,
} from '@quiz-arena/shared';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../auth/crypto.js';
import { arenaStore } from '../infrastructure/store/local-store.js';
import { liveEngine } from '../domain/live-engine.js';

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.split('=');
    if (k && rest.length > 0) {
      out[k.trim()] = decodeURIComponent(rest.join('=').trim());
    }
  }
  return out;
}

export function attachRealtimeGateway(io: SocketIOServer) {
  liveEngine.attachIO(io);

  io.on('connection', (socket) => {
    const auth = (socket.handshake.auth ?? {}) as {
      role?: 'referee' | 'host' | 'player';
      competitionId?: string;
      teamSessionToken?: string;
      staffToken?: string;
    };

    const role = auth.role;
    const competitionId = auth.competitionId;

    if (!role || !competitionId) {
      socket.emit(SERVER_EVENTS.STATE_SYNC, {
        serverTimeMs: Date.now(),
        phase: 'WAITING',
      });
      return;
    }

    const comp = liveEngine.getCompetition(competitionId);
    if (!comp) {
      socket.emit('error', { code: 'COMPETITION_NOT_FOUND' });
      socket.disconnect();
      return;
    }

    // ------------------------------------------------------------------------
    // PLAYER SOCKET CONNECTION (Role-Scoped: players + team:{id})
    // ------------------------------------------------------------------------
    if (role === 'player') {
      const token = auth.teamSessionToken;
      const session = token
        ? arenaStore.teamSessions.find(
            (s) =>
              s.sessionToken === token &&
              s.competitionId === competitionId &&
              s.isActive,
          )
        : undefined;

      if (!session) {
        socket.emit('error', { code: 'INVALID_TEAM_SESSION' });
        socket.disconnect();
        return;
      }

      session.socketId = socket.id;
      session.isOnline = true;
      session.lastSeenAt = new Date().toISOString();
      session.disconnectedAt = null;
      arenaStore.save();

      void socket.join(socketRooms.players(competitionId));
      void socket.join(socketRooms.team(competitionId, session.teamId));

      const playerState = liveEngine.buildPlayerState(comp, session.teamId);
      socket.emit(SERVER_EVENTS.STATE_SYNC, playerState);

      // Notify referee & host of online presence (logged in connectivity_events, NEVER a strike!)
      liveEngine.logConnectivityEvent({
        competitionId,
        teamId: session.teamId,
        role: 'PLAYER',
        eventType: 'SOCKET_RECONNECTED',
        socketId: socket.id,
      });
      io.to(socketRooms.referee(competitionId)).emit(
        SERVER_EVENTS.TEAM_RECONNECTED,
        {
          teamId: session.teamId,
          reconnectedAt: session.lastSeenAt,
        },
      );
      liveEngine.broadcastStateSync(comp);

      // Round 1 Answer Submission Command
      socket.on(
        CLIENT_COMMANDS.PLAYER_SUBMIT_ANSWER,
        (
          payload: unknown,
          ack?: (response: { ok: boolean; error?: string; answer?: unknown }) => void,
        ) => {
          const parsed = playerSubmitAnswerSchema.safeParse(payload);
          if (!parsed.success) {
            ack?.({ ok: false, error: 'VALIDATION_ERROR' });
            return;
          }
          const result = liveEngine.submitPlayerAnswer(
            competitionId,
            session.teamId,
            parsed.data,
          );
          ack?.(result);
        },
      );

      // Round 2 Buzzer Press Command (Atomic Single-Winner Lock)
      socket.on(
        CLIENT_COMMANDS.PLAYER_BUZZ,
        (
          payload: unknown,
          ack?: (response: { ok: boolean; outcome: string; reactionTimeMs?: number }) => void,
        ) => {
          const parsed = playerBuzzSchema.safeParse(payload);
          if (!parsed.success) {
            ack?.({ ok: false, outcome: 'REJECTED_CLOSED' });
            return;
          }
          const result = liveEngine.handlePlayerBuzz(
            competitionId,
            session.teamId,
            parsed.data,
          );
          ack?.(result);
        },
      );

      // Anti-Cheat Focus Event Command (Tab hidden / pagehide / blur -> 2-Strike Escalation)
      socket.on(
        CLIENT_COMMANDS.PLAYER_REPORT_FOCUS_EVENT,
        (
          payload: unknown,
          ack?: (response: {
            ok: boolean;
            actionTaken?: string;
            strikeNumber?: number;
            strikeLimit?: number;
            error?: string;
          }) => void,
        ) => {
          const parsed = playerFocusEventSchema.safeParse(payload);
          if (!parsed.success) {
            ack?.({ ok: false, error: 'VALIDATION_ERROR' });
            return;
          }
          const result = liveEngine.reportFocusEvent(
            competitionId,
            session.teamId,
            parsed.data,
          );
          ack?.(result);
        },
      );

      socket.on('disconnect', () => {
        if (session.socketId === socket.id) {
          session.isOnline = false;
          session.disconnectedAt = new Date().toISOString();
          arenaStore.save();
          // Normal disconnect is strictly a Connectivity Event, NEVER an Anti-Cheat Strike!
          liveEngine.logConnectivityEvent({
            competitionId,
            teamId: session.teamId,
            role: 'PLAYER',
            eventType: 'SOCKET_DISCONNECTED',
            socketId: socket.id,
          });
          const currentComp = liveEngine.getCompetition(competitionId);
          if (currentComp) {
            liveEngine.broadcastStateSync(currentComp);
          }
        }
      });

      return;
    }

    // ------------------------------------------------------------------------
    // STAFF SOCKET CONNECTION (Referee / Host Projector)
    // ------------------------------------------------------------------------
    const cookies = parseCookieHeader(socket.handshake.headers.cookie);
    const staffToken = auth.staffToken ?? cookies[SESSION_COOKIE_NAME];
    const staffPayload = staffToken ? verifySessionToken(staffToken) : null;

    if (!staffPayload) {
      socket.emit('error', { code: 'UNAUTHORIZED' });
      socket.disconnect();
      return;
    }

    const isAdmin =
      staffPayload.roles.includes('SUPER_ADMIN') ||
      staffPayload.roles.includes('ADMIN');
    const isAssignedRef = comp.referees.some(
      (r) => r.userId === staffPayload.sub,
    );

    if (!isAdmin && !isAssignedRef) {
      socket.emit('error', { code: 'FORBIDDEN' });
      socket.disconnect();
      return;
    }

    if (role === 'referee') {
      void socket.join(socketRooms.referee(competitionId));
      socket.emit(SERVER_EVENTS.STATE_SYNC, liveEngine.buildRefereeState(comp));
    } else if (role === 'host') {
      void socket.join(socketRooms.host(competitionId));
      liveEngine.registerHostConnected(competitionId, socket.id);
      socket.emit(SERVER_EVENTS.STATE_SYNC, liveEngine.buildHostState(comp));
      socket.on('disconnect', () => {
        liveEngine.registerHostDisconnected(competitionId, socket.id);
      });
    }
  });
}
