import crypto from 'node:crypto';
import type { Server as SocketIOServer } from 'socket.io';
import {
  SERVER_EVENTS,
  socketRooms,
  type AntiCheatEventType,
  type ConnectivityEventType,
  type RoleCode,
  type SessionEventType,
} from '@quiz-arena/shared';
import { arenaStore } from '../infrastructure/store/local-store.js';
import type {
  AntiCheatEventRecord,
  BuzzerCycleRecord,
  CompetitionQuestionSnapshot,
  CompetitionRecord,
  CompetitionRoundRecord,
  ConnectivityEventRecord,
  ScoreLedgerRecord,
  SessionEventRecord,
} from '../infrastructure/store/types.js';

export interface LeaderboardEntry {
  rank: number;
  delta: number;
  teamId: string;
  teamCode: string;
  teamName: string;
  institution: string;
  totalScore: number;
  roundScores: Record<string, number>;
  correctCount: number;
  avgResponseTimeMs: number | null;
}

export interface StaffActor {
  userId: string;
  fullName: string;
  role: RoleCode;
}

class LiveCompetitionEngine {
  private io: SocketIOServer | null = null;
  private activeTimers = new Map<string, NodeJS.Timeout>();
  // Synchronous single-winner atomic lock per buzzerCycleId
  private buzzerLocks = new Set<string>();
  // Connected Host Projector sockets per competitionId (for AUTO_PAUSE policy)
  private hostSockets = new Map<string, Set<string>>();

  public attachIO(io: SocketIOServer) {
    this.io = io;
  }

  public getHostOnlineCount(compId: string): number {
    return this.hostSockets.get(compId)?.size ?? 0;
  }

  public getCompetition(compId: string): CompetitionRecord | null {
    return arenaStore.data.competitions.find((c) => c.id === compId) ?? null;
  }

  private getCurrentRound(comp: CompetitionRecord): CompetitionRoundRecord | null {
    if (!comp.liveState.currentRoundId) return comp.rounds[0] ?? null;
    return (
      comp.rounds.find((r) => r.id === comp.liveState.currentRoundId) ??
      comp.rounds[0] ??
      null
    );
  }

  private getCurrentQuestion(
    comp: CompetitionRecord,
  ): CompetitionQuestionSnapshot | null {
    const round = this.getCurrentRound(comp);
    if (!round || !comp.liveState.currentQuestionId) return null;
    return (
      round.questions.find((q) => q.id === comp.liveState.currentQuestionId) ??
      null
    );
  }

  private clearTimer(compId: string) {
    const handle = this.activeTimers.get(compId);
    if (handle) {
      clearTimeout(handle);
      this.activeTimers.delete(compId);
    }
  }

  private scheduleTimer(compId: string, durationMs: number) {
    this.clearTimer(compId);
    const delay = Math.max(0, durationMs);
    const handle = setTimeout(() => {
      this.activeTimers.delete(compId);
      try {
        this.finishTimer(compId);
      } catch (err) {
        console.error('Auto finishTimer error:', err);
      }
    }, delay);
    this.activeTimers.set(compId, handle);
  }

  public isTeamOnline(compId: string, teamId: string): boolean {
    return arenaStore.teamSessions.some(
      (s) => s.competitionId === compId && s.teamId === teamId && s.isActive && s.isOnline,
    );
  }

  public computeLeaderboard(comp: CompetitionRecord): {
    overallRankings: LeaderboardEntry[];
    roundRankings: Record<string, LeaderboardEntry[]>;
  } {
    const ledger = arenaStore.scoreLedger.filter(
      (l) => l.competitionId === comp.id,
    );
    const answers = arenaStore.playerAnswers.filter(
      (a) => a.competitionId === comp.id,
    );
    const prevRanks = comp.liveState.previousRankMap ?? {};

    const rows = comp.teams.map((team) => {
      const teamLedger = ledger.filter((l) => l.teamId === team.id);
      const totalScore = teamLedger.reduce((sum, l) => sum + l.deltaPoints, 0);
      const roundScores: Record<string, number> = {};
      for (const r of comp.rounds) {
        roundScores[r.id] = teamLedger
          .filter((l) => l.roundId === r.id)
          .reduce((sum, l) => sum + l.deltaPoints, 0);
      }
      const teamAnswers = answers.filter((a) => a.teamId === team.id);
      const correctCount = teamAnswers.filter((a) => a.isCorrect === true).length;
      const times = teamAnswers
        .map((a) => a.responseTimeMs)
        .filter((ms): ms is number => typeof ms === 'number');
      const avgResponseTimeMs =
        times.length > 0
          ? Math.round(times.reduce((s, n) => s + n, 0) / times.length)
          : null;

      return {
        teamId: team.id,
        teamCode: team.teamCode,
        teamName: team.teamName,
        institution: team.institution,
        totalScore,
        roundScores,
        correctCount,
        avgResponseTimeMs,
      };
    });

    rows.sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      const aTime = a.avgResponseTimeMs ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.avgResponseTimeMs ?? Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
      return a.teamCode.localeCompare(b.teamCode);
    });

    const overallRankings: LeaderboardEntry[] = rows.map((row, idx) => {
      const rank = idx + 1;
      const prev = prevRanks[row.teamId];
      const delta = prev ? prev - rank : 0;
      return { rank, delta, ...row };
    });

    const roundRankings: Record<string, LeaderboardEntry[]> = {};
    for (const r of comp.rounds) {
      const sorted = rows
        .slice()
        .sort((a, b) => (b.roundScores[r.id] ?? 0) - (a.roundScores[r.id] ?? 0));
      roundRankings[r.id] = sorted.map((row, idx) => ({
        rank: idx + 1,
        delta: 0,
        ...row,
      }));
    }

    return { overallRankings, roundRankings };
  }

  private getQuestionSubmissionStats(comp: CompetitionRecord, questionId: string) {
    const qAnswers = arenaStore.playerAnswers.filter(
      (a) => a.competitionQuestionId === questionId,
    );
    const submitted = qAnswers.filter((a) => a.status === 'SUBMITTED');
    const optionStats: Record<string, number> = {};
    for (const ans of submitted) {
      if (ans.selectedOptionKey) {
        optionStats[ans.selectedOptionKey] =
          (optionStats[ans.selectedOptionKey] ?? 0) + 1;
      }
    }
    return {
      submittedCount: submitted.length,
      totalActiveTeams: comp.teams.filter((t) => t.status !== 'DISQUALIFIED').length,
      optionStats,
      submittedTeamIds: submitted.map((a) => a.teamId),
    };
  }

  private getCurrentBuzzerCycle(comp: CompetitionRecord): BuzzerCycleRecord | null {
    if (!comp.liveState.currentBuzzerCycleId) return null;
    return (
      arenaStore.buzzerCycles.find(
        (c) => c.id === comp.liveState.currentBuzzerCycleId,
      ) ?? null
    );
  }

  private getQuestionBuzzerCycles(questionId: string): BuzzerCycleRecord[] {
    return arenaStore.buzzerCycles
      .filter((c) => c.competitionQuestionId === questionId)
      .sort((a, b) => a.cycleNumber - b.cycleNumber);
  }

  // ==========================================================================
  // ROLE-SCOPED STATE PROJECTIONS (GUARANTEES ZERO ANSWER LEAKAGE)
  // ==========================================================================

  public buildHostState(comp: CompetitionRecord) {
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    const isRevealed = comp.liveState.phase === 'ANSWER_REVEALED';
    const stats = question
      ? this.getQuestionSubmissionStats(comp, question.id)
      : { submittedCount: 0, totalActiveTeams: comp.teams.length, optionStats: {} };
    const leaderboard = this.computeLeaderboard(comp);
    const cycle = this.getCurrentBuzzerCycle(comp);
    const winnerTeam = cycle?.winnerTeamId
      ? comp.teams.find((t) => t.id === cycle.winnerTeamId) ?? null
      : null;
    const winnerRank = winnerTeam
      ? leaderboard.overallRankings.find((r) => r.teamId === winnerTeam.id)
      : null;

    return {
      serverTimeMs: Date.now(),
      competition: {
        id: comp.id,
        title: comp.title,
        code: comp.code,
        status: comp.status,
      },
      phase: comp.liveState.phase,
      isPaused: comp.liveState.isPaused,
      pauseReason: comp.liveState.pauseReason ?? null,
      timerStartedAt: comp.liveState.timerStartedAt ?? null,
      timerEndsAt: comp.liveState.timerEndsAt ?? null,
      timerRemainingMs: comp.liveState.timerRemainingMs ?? null,
      currentRound: round
        ? {
            id: round.id,
            orderIndex: round.orderIndex,
            title: round.title,
            format: round.format,
            defaultTimeLimitSec: round.defaultTimeLimitSec,
            defaultCorrectPoints: round.defaultCorrectPoints,
            defaultWrongPoints: round.defaultWrongPoints,
            totalQuestions: round.questions.length,
          }
        : null,
      currentQuestion: question
        ? {
            id: question.id,
            orderIndex: question.orderIndex,
            questionNumber: question.orderIndex + 1,
            totalQuestionsInRound: round?.questions.length ?? 0,
            prompt: question.snapshotPrompt,
            mediaUrl: question.snapshotMediaUrl,
            questionType: question.snapshotQuestionType,
            options: question.snapshotOptions,
            points: question.correctPointsOverride ?? round?.defaultCorrectPoints ?? 10,
            timeLimitSec:
              question.timeLimitSecOverride ?? round?.defaultTimeLimitSec ?? 30,
            // CRITICAL: Answer key & explanation strictly NULL until ANSWER_REVEALED!
            correctOptionKey: isRevealed ? question.snapshotCorrectKey : null,
            referenceAnswer: isRevealed ? question.snapshotReferenceAnswer : null,
            explanation: isRevealed ? question.snapshotExplanation : null,
          }
        : null,
      // Audience-First Buzzer State: ONLY shows status, winner & judgment result.
      // NEVER exposes eliminatedTeamIds, anti-cheat, or internal telemetry!
      buzzerState:
        round?.format === 'BUZZER_BATTLE'
          ? {
              cycleNumber: cycle?.cycleNumber ?? 0,
              status: cycle?.status ?? 'CLOSED',
              hostStatus:
                cycle?.status === 'WON'
                  ? 'WAITING_FOR_ANSWER'
                  : cycle?.status === 'OPEN'
                    ? 'BUZZER_OPEN'
                    : 'BUZZER_CLOSED',
              winnerTeamName: winnerTeam?.teamName ?? null,
              winnerInstitution: winnerTeam?.institution ?? null,
              winnerNewTotalScore: winnerRank?.totalScore ?? winnerTeam?.cachedTotalScore ?? null,
              judgmentResult: cycle?.judgmentResult ?? null,
              pointsAwarded: cycle?.pointsAwarded ?? null,
            }
          : null,
      submissionProgress: {
        submittedCount: stats.submittedCount,
        totalActiveTeams: stats.totalActiveTeams,
        optionStats: isRevealed ? stats.optionStats : null,
      },
      connectedTeams: comp.teams.map((t) => ({
        id: t.id,
        teamCode: t.teamCode,
        teamName: t.teamName,
        institution: t.institution,
        isOnline: this.isTeamOnline(comp.id, t.id),
      })),
      roundsSummary: comp.rounds.map((r) => ({ id: r.id, title: r.title, orderIndex: r.orderIndex })),
      leaderboard,
    };
  }

  public buildPlayerState(comp: CompetitionRecord, teamId: string) {
    const team = comp.teams.find((t) => t.id === teamId);
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    const isRevealed = comp.liveState.phase === 'ANSWER_REVEALED';
    const activeDisplayMode =
      comp.liveState.activeMobileOptionDisplayMode ??
      round?.mobileOptionDisplayMode ??
      'LETTER_ONLY';

    const myAnswer = question
      ? arenaStore.playerAnswers.find(
          (a) =>
            a.competitionQuestionId === question.id && a.teamId === teamId,
        ) ?? null
      : null;

    const leaderboard = this.computeLeaderboard(comp);
    const myRank = leaderboard.overallRankings.find((r) => r.teamId === teamId);

    const cycle = this.getCurrentBuzzerCycle(comp);
    const eliminatedIds = comp.liveState.eliminatedTeamIds ?? [];
    const isEliminated = eliminatedIds.includes(teamId);
    const winnerTeam = cycle?.winnerTeamId
      ? comp.teams.find((t) => t.id === cycle.winnerTeamId) ?? null
      : null;

    let playerBuzzerStatus:
      | 'BUZZER_OPEN'
      | 'BUZZER_CLOSED'
      | 'YOU_WON'
      | 'NOT_SELECTED'
      | 'ELIMINATED' = 'BUZZER_CLOSED';

    if (isEliminated) {
      playerBuzzerStatus = 'ELIMINATED';
    } else if (comp.liveState.phase === 'BUZZER_OPEN' && cycle?.status === 'OPEN') {
      playerBuzzerStatus = 'BUZZER_OPEN';
    } else if (comp.liveState.phase === 'BUZZER_WINNER' && cycle?.winnerTeamId) {
      playerBuzzerStatus =
        cycle.winnerTeamId === teamId ? 'YOU_WON' : 'NOT_SELECTED';
    }

    return {
      serverTimeMs: Date.now(),
      competition: {
        id: comp.id,
        title: comp.title,
        code: comp.code,
        status: comp.status,
      },
      team: team
        ? {
            id: team.id,
            teamCode: team.teamCode,
            teamName: team.teamName,
            institution: team.institution,
            isLocked: team.isLocked,
            lockedReason: team.lockedReason ?? null,
            violationCount: team.violationCount,
            antiCheatStrikeLimit:
              arenaStore.data.settings.defaultAntiCheatStrikeLimit || 2,
            totalScore: myRank?.totalScore ?? team.cachedTotalScore,
            rank: myRank?.rank ?? null,
          }
        : null,
      phase: comp.liveState.phase,
      isPaused: comp.liveState.isPaused,
      pauseReason: comp.liveState.pauseReason ?? null,
      timerStartedAt: comp.liveState.timerStartedAt ?? null,
      timerEndsAt: comp.liveState.timerEndsAt ?? null,
      timerRemainingMs: comp.liveState.timerRemainingMs ?? null,
      currentRound: round
        ? {
            id: round.id,
            title: round.title,
            format: round.format,
            mobileOptionDisplayMode: activeDisplayMode,
          }
        : null,
      currentQuestion: question
        ? {
            id: question.id,
            questionNumber: question.orderIndex + 1,
            totalQuestionsInRound: round?.questions.length ?? 0,
            timeLimitSec:
              question.timeLimitSecOverride ?? round?.defaultTimeLimitSec ?? 30,
            mobileOptionDisplayMode: activeDisplayMode,
            options: question.snapshotOptions.map((o) =>
              activeDisplayMode === 'LETTER_AND_TEXT'
                ? { key: o.key, text: o.text, mediaUrl: o.mediaUrl }
                : { key: o.key },
            ),
            correctOptionKey: isRevealed ? question.snapshotCorrectKey : null,
          }
        : null,
      // Round 2 VERBAL Only: strictly status & BUZZ trigger metadata (NO mobile answer input)
      buzzerState:
        round?.format === 'BUZZER_BATTLE'
          ? {
              cycleId: cycle?.id ?? null,
              cycleNumber: cycle?.cycleNumber ?? 0,
              playerStatus: playerBuzzerStatus,
              isEligible: !isEliminated && !team?.isLocked,
              winnerTeamName: winnerTeam?.teamName ?? null,
            }
          : null,
      myAnswer: myAnswer
        ? {
            selectedOptionKey: myAnswer.selectedOptionKey,
            status: myAnswer.status,
            isCorrect: isRevealed ? myAnswer.isCorrect : null,
            pointsAwarded: isRevealed ? myAnswer.pointsAwarded : null,
            serverReceivedAt: myAnswer.serverReceivedAt,
          }
        : null,
    };
  }

  public buildRefereeState(comp: CompetitionRecord) {
    const hostState = this.buildHostState(comp);
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    const qAnswers = question
      ? arenaStore.playerAnswers.filter(
          (a) => a.competitionQuestionId === question.id,
        )
      : [];
    const cycle = this.getCurrentBuzzerCycle(comp);
    const qCycles = question ? this.getQuestionBuzzerCycles(question.id) : [];
    const eliminatedIds = comp.liveState.eliminatedTeamIds ?? [];
    const winnerAttempt = cycle
      ? arenaStore.buzzerAttempts.find(
          (a) => a.buzzerCycleId === cycle.id && a.outcome === 'WINNER',
        ) ?? null
      : null;

    return {
      ...hostState,
      currentQuestion: question
        ? {
            ...hostState.currentQuestion!,
            correctOptionKey: question.snapshotCorrectKey,
            referenceAnswer: question.snapshotReferenceAnswer,
            explanation: question.snapshotExplanation,
          }
        : null,
      // Referee-Only full Buzzer diagnostics (includes eliminatedTeams & full cycle history!)
      buzzerState:
        round?.format === 'BUZZER_BATTLE'
          ? {
              cycleId: cycle?.id ?? null,
              cycleNumber: cycle?.cycleNumber ?? 0,
              status: cycle?.status ?? 'CLOSED',
              winnerTeamId: cycle?.winnerTeamId ?? null,
              winnerTeamName: hostState.buzzerState?.winnerTeamName ?? null,
              reactionTimeMs: winnerAttempt?.reactionTimeMs ?? null,
              judgmentResult: cycle?.judgmentResult ?? null,
              eliminatedTeams: comp.teams
                .filter((t) => eliminatedIds.includes(t.id))
                .map((t) => ({ id: t.id, teamCode: t.teamCode, teamName: t.teamName })),
              cycleHistory: qCycles.map((c) => {
                const wt = c.winnerTeamId
                  ? comp.teams.find((t) => t.id === c.winnerTeamId)
                  : null;
                return {
                  id: c.id,
                  cycleNumber: c.cycleNumber,
                  status: c.status,
                  winnerTeamName: wt?.teamName ?? null,
                  judgmentResult: c.judgmentResult,
                  judgmentReason: c.judgmentReason,
                  pointsAwarded: c.pointsAwarded,
                  judgedByName: c.judgedByName,
                  judgedAt: c.judgedAt,
                };
              }),
            }
          : null,
      rounds: comp.rounds.map((r) => ({
        id: r.id,
        orderIndex: r.orderIndex,
        title: r.title,
        format: r.format,
        mobileOptionDisplayMode: r.mobileOptionDisplayMode,
        defaultTimeLimitSec: r.defaultTimeLimitSec,
        defaultCorrectPoints: r.defaultCorrectPoints,
        defaultWrongPoints: r.defaultWrongPoints,
        questions: r.questions.map((q) => ({
          id: q.id,
          orderIndex: q.orderIndex,
          questionNumber: q.orderIndex + 1,
          snapshotPrompt: q.snapshotPrompt,
          status: q.status,
          points: q.correctPointsOverride ?? r.defaultCorrectPoints,
          timeLimitSec: q.timeLimitSecOverride ?? r.defaultTimeLimitSec,
        })),
      })),
      teams: comp.teams.map((t) => {
        const ans = qAnswers.find((a) => a.teamId === t.id);
        const rankRow = hostState.leaderboard.overallRankings.find(
          (r) => r.teamId === t.id,
        );
        return {
          id: t.id,
          teamCode: t.teamCode,
          teamName: t.teamName,
          institution: t.institution,
          isOnline: this.isTeamOnline(comp.id, t.id),
          isLocked: t.isLocked,
          lockedReason: t.lockedReason ?? null,
          violationCount: t.violationCount,
          totalScore: rankRow?.totalScore ?? t.cachedTotalScore,
          rank: rankRow?.rank ?? null,
          isEliminatedInCurrentQuestion: eliminatedIds.includes(t.id),
          currentAnswer: ans
            ? {
                status: ans.status,
                selectedOptionKey: ans.selectedOptionKey,
                isCorrect: ans.isCorrect,
                responseTimeMs: ans.responseTimeMs,
              }
            : null,
        };
      }),
      activeRoundFormat: round?.format ?? null,
      activeMobileOptionDisplayMode:
        comp.liveState.activeMobileOptionDisplayMode ??
        round?.mobileOptionDisplayMode ??
        'LETTER_ONLY',
      hostOnlineCount: this.getHostOnlineCount(comp.id),
      hostDisconnectPolicy: comp.hostDisconnectPolicy,
      antiCheatStrikeLimit:
        arenaStore.data.settings.defaultAntiCheatStrikeLimit || 2,
      // Strictly separated 3-table telemetry (Referee-only, NEVER sent to Host!)
      eventsSummary: {
        antiCheatEvents: arenaStore.antiCheatEvents
          .filter((e) => e.competitionId === comp.id)
          .slice(0, 50)
          .map((e) => {
            const tm = comp.teams.find((t) => t.id === e.teamId);
            return {
              ...e,
              teamCode: tm?.teamCode ?? '',
              teamName: tm?.teamName ?? '',
            };
          }),
        connectivityEvents: arenaStore.connectivityEvents
          .filter((e) => e.competitionId === comp.id)
          .slice(0, 50)
          .map((e) => {
            const tm = e.teamId ? comp.teams.find((t) => t.id === e.teamId) : null;
            return {
              ...e,
              teamCode: tm?.teamCode ?? null,
              teamName: tm?.teamName ?? null,
            };
          }),
        sessionEvents: arenaStore.sessionEvents
          .filter((e) => e.competitionId === comp.id)
          .slice(0, 50)
          .map((e) => {
            const tm = comp.teams.find((t) => t.id === e.teamId);
            return {
              ...e,
              teamCode: tm?.teamCode ?? '',
              teamName: tm?.teamName ?? '',
            };
          }),
      },
    };
  }

  public broadcastStateSync(comp: CompetitionRecord) {
    if (!this.io) return;
    this.io
      .to(socketRooms.referee(comp.id))
      .emit(SERVER_EVENTS.STATE_SYNC, this.buildRefereeState(comp));
    this.io
      .to(socketRooms.host(comp.id))
      .emit(SERVER_EVENTS.STATE_SYNC, this.buildHostState(comp));
    for (const team of comp.teams) {
      this.io
        .to(socketRooms.team(comp.id, team.id))
        .emit(SERVER_EVENTS.STATE_SYNC, this.buildPlayerState(comp, team.id));
    }
  }

  // ==========================================================================
  // AUTHORITATIVE STATE TRANSITIONS (ROUND 1: SIMULTANEOUS QUIZ)
  // ==========================================================================

  public startCompetition(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const firstRound = comp.rounds[0];
    if (!firstRound) throw new Error('NO_ROUNDS');

    const now = new Date().toISOString();
    comp.status = 'LIVE';
    comp.startedAt ??= now;
    comp.liveState.currentRoundId = firstRound.id;
    comp.liveState.currentQuestionId = null;
    comp.liveState.phase = 'ROUND_INTRO';
    comp.liveState.isPaused = false;
    comp.liveState.pausedAt = null;
    comp.liveState.updatedAt = now;
    firstRound.status = 'ACTIVE';

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COMPETITION_STARTED',
      entityType: 'competition',
      entityId: comp.id,
    });

    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.COMPETITION_STARTED, {
      competitionId: comp.id,
      startedAt: now,
      currentRoundId: firstRound.id,
    });
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.COMPETITION_STARTED, {
      competitionId: comp.id,
      startedAt: now,
      currentRoundId: firstRound.id,
    });
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.COMPETITION_STARTED, {
      competitionId: comp.id,
      startedAt: now,
      currentRoundId: firstRound.id,
    });
    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public displayQuestion(
    compId: string,
    roundId: string,
    questionId: string,
    actor: StaffActor,
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const round = comp.rounds.find((r) => r.id === roundId);
    const question = round?.questions.find((q) => q.id === questionId);
    if (!round || !question) throw new Error('QUESTION_NOT_FOUND');

    this.clearTimer(comp.id);
    const now = new Date().toISOString();
    if (comp.status === 'READY' || comp.status === 'DRAFT') {
      comp.status = 'LIVE';
      comp.startedAt ??= now;
    }

    // Lock activeMobileOptionDisplayMode for this question so mid-flight edits do not affect it!
    comp.liveState.currentRoundId = round.id;
    comp.liveState.currentQuestionId = question.id;
    comp.liveState.currentBuzzerCycleId = null;
    comp.liveState.activeMobileOptionDisplayMode = round.mobileOptionDisplayMode;
    comp.liveState.phase = 'QUESTION_DISPLAYED';
    comp.liveState.isPaused = false;
    comp.liveState.pausedAt = null;
    comp.liveState.timerStartedAt = null;
    comp.liveState.timerEndsAt = null;
    comp.liveState.timerRemainingMs = null;
    comp.liveState.eliminatedTeamIds = [];
    comp.liveState.updatedAt = now;
    question.status = 'DISPLAYED';
    arenaStore.save();

    if (this.io) {
      const refState = this.buildRefereeState(comp);
      const hostState = this.buildHostState(comp);
      this.io
        .to(socketRooms.referee(comp.id))
        .emit(SERVER_EVENTS.QUESTION_DISPLAYED, refState.currentQuestion);
      this.io
        .to(socketRooms.host(comp.id))
        .emit(SERVER_EVENTS.QUESTION_DISPLAYED, hostState.currentQuestion);
      for (const team of comp.teams) {
        const pState = this.buildPlayerState(comp, team.id);
        this.io
          .to(socketRooms.team(comp.id, team.id))
          .emit(SERVER_EVENTS.QUESTION_DISPLAYED, pState.currentQuestion);
      }
    }

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'QUESTION_DISPLAYED',
      entityType: 'competition_question',
      entityId: question.id,
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public startTimer(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    if (!round || !question) throw new Error('NO_ACTIVE_QUESTION');
    if (round.format !== 'SIMULTANEOUS_QUIZ') {
      throw new Error('NOT_SIMULTANEOUS_ROUND');
    }
    if (comp.liveState.phase !== 'QUESTION_DISPLAYED') {
      throw new Error('INVALID_PHASE_FOR_TIMER');
    }

    const durationSec =
      question.timeLimitSecOverride ?? round.defaultTimeLimitSec;
    const durationMs = durationSec * 1000;
    const nowMs = Date.now();
    const endsAtMs = nowMs + durationMs;

    comp.liveState.phase = 'TIMER_RUNNING';
    comp.liveState.isPaused = false;
    comp.liveState.timerStartedAt = new Date(nowMs).toISOString();
    comp.liveState.timerEndsAt = new Date(endsAtMs).toISOString();
    comp.liveState.timerRemainingMs = durationMs;
    comp.liveState.updatedAt = new Date(nowMs).toISOString();
    question.status = 'ACTIVE';
    arenaStore.save();

    this.scheduleTimer(comp.id, durationMs);

    const payload = {
      questionId: question.id,
      durationMs,
      serverNow: nowMs,
      timerEndsAt: endsAtMs,
    };
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.TIMER_STARTED, payload);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.TIMER_STARTED, payload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.TIMER_STARTED, payload);

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'TIMER_STARTED',
      entityType: 'competition_question',
      entityId: question.id,
      afterState: { durationSec },
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public finishTimer(compId: string, actor?: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    if (!round || !question) return null;
    if (comp.liveState.phase !== 'TIMER_RUNNING') {
      return this.buildRefereeState(comp);
    }

    this.clearTimer(comp.id);
    const nowIso = new Date().toISOString();
    comp.liveState.phase = 'TIMER_FINISHED';
    comp.liveState.isPaused = false;
    comp.liveState.timerRemainingMs = 0;
    comp.liveState.updatedAt = nowIso;

    // Record UNANSWERED for every active team that did not submit
    for (const team of comp.teams) {
      if (team.status === 'DISQUALIFIED') continue;
      const exists = arenaStore.playerAnswers.some(
        (a) =>
          a.competitionQuestionId === question.id && a.teamId === team.id,
      );
      if (!exists) {
        arenaStore.playerAnswers.push({
          id: crypto.randomUUID(),
          competitionId: comp.id,
          roundId: round.id,
          competitionQuestionId: question.id,
          teamId: team.id,
          selectedOptionKey: null,
          status: 'UNANSWERED',
          isCorrect: null,
          serverReceivedAt: nowIso,
          responseTimeMs: null,
          clientRequestId: crypto.randomUUID(),
          pointsAwarded: null,
        });
      }
    }

    arenaStore.save();

    if (actor) {
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: actor.userId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'TIMER_FINISHED_EARLY',
        entityType: 'competition_question',
        entityId: question.id,
      });
    }

    const stats = this.getQuestionSubmissionStats(comp, question.id);
    const payload = {
      questionId: question.id,
      finishedAt: nowIso,
      submittedCount: stats.submittedCount,
      totalActiveTeams: stats.totalActiveTeams,
    };
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.TIMER_FINISHED, payload);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.TIMER_FINISHED, payload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.TIMER_FINISHED, payload);

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public submitPlayerAnswer(
    compId: string,
    teamId: string,
    input: { questionId: string; optionKey: string; clientRequestId: string },
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) return { ok: false, error: 'COMPETITION_NOT_FOUND' as const };

    const team = comp.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'TEAM_NOT_FOUND' as const };
    if (team.isLocked) return { ok: false, error: 'TEAM_LOCKED' as const };

    if (comp.liveState.isPaused) {
      return { ok: false, error: 'COMPETITION_PAUSED' as const };
    }
    if (comp.liveState.phase !== 'TIMER_RUNNING') {
      return { ok: false, error: 'NOT_ACCEPTING_ANSWERS' as const };
    }

    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    if (!round || !question || question.id !== input.questionId) {
      return { ok: false, error: 'QUESTION_MISMATCH' as const };
    }

    // Strict Server-Authoritative Timer Cutoff (0ms grace)
    const nowMs = Date.now();
    const endsAtMs = comp.liveState.timerEndsAt
      ? new Date(comp.liveState.timerEndsAt).getTime()
      : 0;
    if (nowMs > endsAtMs) {
      return { ok: false, error: 'TIMER_EXPIRED' as const };
    }

    const normalizedKey = input.optionKey.trim().toUpperCase();
    const validOption = question.snapshotOptions.some(
      (o) => o.key.toUpperCase() === normalizedKey,
    );
    if (!validOption) {
      return { ok: false, error: 'INVALID_OPTION' as const };
    }

    // Immutability & Duplicate Prevention (Unique per competitionQuestionId + teamId)
    const existing = arenaStore.playerAnswers.find(
      (a) =>
        a.competitionQuestionId === question.id && a.teamId === team.id,
    );
    if (existing) {
      if (existing.clientRequestId === input.clientRequestId) {
        return { ok: true, answer: existing, idempotent: true };
      }
      return { ok: false, error: 'ALREADY_SUBMITTED' as const };
    }

    const startedMs = comp.liveState.timerStartedAt
      ? new Date(comp.liveState.timerStartedAt).getTime()
      : nowMs;
    const record = {
      id: crypto.randomUUID(),
      competitionId: comp.id,
      roundId: round.id,
      competitionQuestionId: question.id,
      teamId: team.id,
      selectedOptionKey: normalizedKey,
      status: 'SUBMITTED' as const,
      isCorrect: null,
      serverReceivedAt: new Date(nowMs).toISOString(),
      responseTimeMs: Math.max(0, nowMs - startedMs),
      clientRequestId: input.clientRequestId,
      pointsAwarded: null,
    };

    arenaStore.playerAnswers.push(record);
    arenaStore.save();

    const stats = this.getQuestionSubmissionStats(comp, question.id);

    // Emit role-scoped answer:submitted
    // Team receives its own confirmation
    this.io?.to(socketRooms.team(comp.id, team.id)).emit(SERVER_EVENTS.ANSWER_SUBMITTED, {
      questionId: question.id,
      selectedOptionKey: normalizedKey,
      status: 'SUBMITTED',
    });
    // Host receives ONLY aggregate submittedCount (NEVER the chosen option!)
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.ANSWER_SUBMITTED, {
      submittedCount: stats.submittedCount,
      totalActiveTeams: stats.totalActiveTeams,
    });
    // Referee receives teamId + count
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.ANSWER_SUBMITTED, {
      teamId: team.id,
      submittedCount: stats.submittedCount,
      totalActiveTeams: stats.totalActiveTeams,
    });

    this.broadcastStateSync(comp);
    return { ok: true, answer: record };
  }

  public revealAnswer(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    if (!round || !question) throw new Error('NO_ACTIVE_QUESTION');

    if (comp.liveState.phase === 'TIMER_RUNNING') {
      this.finishTimer(comp.id, actor);
    }

    // Snapshot previous ranks for Rank Delta calculation
    const beforeBoard = this.computeLeaderboard(comp);
    const prevRankMap: Record<string, number> = {};
    for (const row of beforeBoard.overallRankings) {
      prevRankMap[row.teamId] = row.rank;
    }

    // Guard against double-scoring if revealAnswer is called again on same question
    const alreadyScored = arenaStore.scoreLedger.some(
      (l) => l.competitionQuestionId === question.id && l.entryType !== 'MANUAL_ADJUSTMENT',
    );

    const correctPts =
      question.correctPointsOverride ?? round.defaultCorrectPoints;
    const wrongPts = question.wrongPointsOverride ?? round.defaultWrongPoints;
    const unansPts =
      question.unansweredPointsOverride ?? round.defaultUnansweredPoints;

    if (!alreadyScored && round.format === 'SIMULTANEOUS_QUIZ') {
      const qAnswers = arenaStore.playerAnswers.filter(
        (a) => a.competitionQuestionId === question.id,
      );

      for (const ans of qAnswers) {
        const team = comp.teams.find((t) => t.id === ans.teamId);
        if (!team) continue;

        let entryType: ScoreLedgerRecord['entryType'];
        let delta: number;
        if (ans.status === 'UNANSWERED' || !ans.selectedOptionKey) {
          ans.isCorrect = false;
          entryType = 'AUTO_UNANSWERED';
          delta = unansPts;
        } else if (
          question.snapshotCorrectKey &&
          ans.selectedOptionKey.toUpperCase() ===
            question.snapshotCorrectKey.toUpperCase()
        ) {
          ans.isCorrect = true;
          entryType = 'AUTO_CORRECT';
          delta = correctPts;
        } else {
          ans.isCorrect = false;
          entryType = 'AUTO_WRONG';
          delta = wrongPts;
        }

        ans.pointsAwarded = delta;

        const currentBal = arenaStore.scoreLedger
          .filter((l) => l.competitionId === comp.id && l.teamId === team.id)
          .reduce((sum, l) => sum + l.deltaPoints, 0);

        let nextBal = currentBal + delta;
        if (!comp.rankingConfig.allowNegativeTotalScore && nextBal < 0) {
          delta = -currentBal;
          nextBal = 0;
        }

        const ledgerEntry: ScoreLedgerRecord = {
          id: crypto.randomUUID(),
          competitionId: comp.id,
          roundId: round.id,
          competitionQuestionId: question.id,
          buzzerCycleId: null,
          teamId: team.id,
          entryType,
          deltaPoints: delta,
          balanceAfter: nextBal,
          reason: null,
          createdBy: actor.userId,
          createdAt: new Date().toISOString(),
        };
        arenaStore.scoreLedger.push(ledgerEntry);
        team.cachedTotalScore = nextBal;

        this.io?.to(socketRooms.team(comp.id, team.id)).emit(SERVER_EVENTS.SCORE_UPDATED, {
          teamId: team.id,
          deltaPoints: delta,
          newTotalScore: nextBal,
          entryType,
        });
      }
    }

    comp.liveState.previousRankMap = prevRankMap;
    comp.liveState.phase = 'ANSWER_REVEALED';
    comp.liveState.updatedAt = new Date().toISOString();
    question.status = 'REVEALED';
    arenaStore.save();

    const stats = this.getQuestionSubmissionStats(comp, question.id);
    const leaderboard = this.computeLeaderboard(comp);

    const revealPayload = {
      questionId: question.id,
      correctOptionKey: question.snapshotCorrectKey,
      explanation: question.snapshotExplanation,
      optionStats: stats.optionStats,
    };

    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.ANSWER_REVEALED, revealPayload);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.ANSWER_REVEALED, revealPayload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.ANSWER_REVEALED, revealPayload);

    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'ANSWER_REVEALED',
      entityType: 'competition_question',
      entityId: question.id,
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public pauseCompetition(compId: string, reason: string, actor?: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    if (comp.liveState.isPaused) return this.buildRefereeState(comp);

    const nowMs = Date.now();
    if (comp.liveState.phase === 'TIMER_RUNNING' && comp.liveState.timerEndsAt) {
      const endsAt = new Date(comp.liveState.timerEndsAt).getTime();
      comp.liveState.timerRemainingMs = Math.max(0, endsAt - nowMs);
      this.clearTimer(comp.id);
    }

    comp.status = 'PAUSED';
    comp.liveState.isPaused = true;
    comp.liveState.pausedAt = new Date(nowMs).toISOString();
    comp.liveState.pauseReason = reason;
    comp.liveState.updatedAt = new Date(nowMs).toISOString();
    arenaStore.save();

    if (actor) {
      arenaStore.appendAudit({
        competitionId: comp.id,
        actorUserId: actor.userId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'COMPETITION_PAUSED',
        entityType: 'competition',
        entityId: comp.id,
        reason,
      });
    }

    const payload = {
      competitionId: comp.id,
      reason,
      pausedAt: comp.liveState.pausedAt,
      timerRemainingMs: comp.liveState.timerRemainingMs ?? null,
    };
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.COMPETITION_PAUSED, payload);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.COMPETITION_PAUSED, payload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.COMPETITION_PAUSED, payload);

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public resumeCompetition(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    if (!comp.liveState.isPaused) return this.buildRefereeState(comp);

    const nowMs = Date.now();
    comp.status = 'LIVE';
    comp.liveState.isPaused = false;
    comp.liveState.pausedAt = null;
    comp.liveState.pauseReason = null;

    if (
      comp.liveState.phase === 'TIMER_RUNNING' &&
      typeof comp.liveState.timerRemainingMs === 'number' &&
      comp.liveState.timerRemainingMs > 0
    ) {
      const newEndsAt = nowMs + comp.liveState.timerRemainingMs;
      comp.liveState.timerEndsAt = new Date(newEndsAt).toISOString();
      this.scheduleTimer(comp.id, comp.liveState.timerRemainingMs);
    }

    comp.liveState.updatedAt = new Date(nowMs).toISOString();
    arenaStore.save();

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COMPETITION_RESUMED',
      entityType: 'competition',
      entityId: comp.id,
    });

    const payload = {
      competitionId: comp.id,
      resumedAt: new Date(nowMs).toISOString(),
      timerEndsAt: comp.liveState.timerEndsAt ?? null,
    };
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.COMPETITION_RESUMED, payload);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.COMPETITION_RESUMED, payload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.COMPETITION_RESUMED, payload);

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public showLeaderboard(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    this.clearTimer(comp.id);
    comp.liveState.phase = 'LEADERBOARD';
    comp.liveState.updatedAt = new Date().toISOString();
    arenaStore.save();

    const leaderboard = this.computeLeaderboard(comp);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'LEADERBOARD_DISPLAYED',
      entityType: 'competition',
      entityId: comp.id,
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public finishCompetition(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    this.clearTimer(comp.id);
    const now = new Date().toISOString();
    comp.status = 'FINISHED';
    comp.finishedAt = now;
    comp.liveState.phase = 'FINISHED';
    comp.liveState.isPaused = false;
    comp.liveState.updatedAt = now;
    arenaStore.save();

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COMPETITION_FINISHED',
      entityType: 'competition',
      entityId: comp.id,
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  // ==========================================================================
  // ROUND 2: BUZZER BATTLE (CONFIRMED VERBAL ONLY — ATOMIC SINGLE WINNER)
  // ==========================================================================

  public openBuzzer(compId: string, actor: StaffActor, isReopen = false) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    if (!round || !question) throw new Error('NO_ACTIVE_QUESTION');
    if (round.format !== 'BUZZER_BATTLE') throw new Error('NOT_BUZZER_ROUND');

    const now = new Date().toISOString();
    const existingCycles = this.getQuestionBuzzerCycles(question.id);
    // Close any stray open cycle before opening a new one
    for (const c of existingCycles) {
      if (c.status === 'OPEN') {
        c.status = 'CLOSED';
        c.closedAt = now;
      }
    }

    const cycle: BuzzerCycleRecord = {
      id: crypto.randomUUID(),
      competitionId: comp.id,
      competitionQuestionId: question.id,
      cycleNumber: existingCycles.length + 1,
      status: 'OPEN',
      openedBy: actor.userId,
      openedAt: now,
      closedAt: null,
      winnerTeamId: null,
      wonAt: null,
      judgmentResult: null,
      judgmentReason: null,
      judgmentIdempotencyKey: null,
      pointsAwarded: null,
      scoreLedgerId: null,
      judgedBy: null,
      judgedByName: null,
      judgedAt: null,
    };

    arenaStore.buzzerCycles.push(cycle);
    comp.liveState.currentBuzzerCycleId = cycle.id;
    comp.liveState.phase = 'BUZZER_OPEN';
    comp.liveState.isPaused = false;
    comp.liveState.updatedAt = now;
    question.status = 'ACTIVE';
    arenaStore.save();

    const eliminatedIds = comp.liveState.eliminatedTeamIds ?? [];
    const eligibleTeamIds = comp.teams
      .filter((t) => !t.isLocked && !eliminatedIds.includes(t.id))
      .map((t) => t.id);

    const eventName = isReopen
      ? SERVER_EVENTS.BUZZER_REOPENED
      : SERVER_EVENTS.BUZZER_OPENED;

    // Host receives Audience-Safe payload (NEVER eliminatedTeamIds!)
    this.io?.to(socketRooms.host(comp.id)).emit(eventName, {
      questionId: question.id,
      cycleId: cycle.id,
      cycleNumber: cycle.cycleNumber,
      openedAt: now,
    });
    // Referee receives full details including eliminatedTeamIds
    this.io?.to(socketRooms.referee(comp.id)).emit(eventName, {
      questionId: question.id,
      cycleId: cycle.id,
      cycleNumber: cycle.cycleNumber,
      eligibleTeamIds,
      eliminatedTeamIds: eliminatedIds,
      openedAt: now,
    });
    for (const team of comp.teams) {
      this.io?.to(socketRooms.team(comp.id, team.id)).emit(eventName, {
        questionId: question.id,
        cycleId: cycle.id,
        cycleNumber: cycle.cycleNumber,
        isEligible: eligibleTeamIds.includes(team.id),
        openedAt: now,
      });
    }

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: isReopen ? 'BUZZER_REOPENED' : 'BUZZER_OPENED',
      entityType: 'buzzer_cycle',
      entityId: cycle.id,
      afterState: { cycleNumber: cycle.cycleNumber },
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public closeBuzzer(compId: string, actor: StaffActor) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const cycle = this.getCurrentBuzzerCycle(comp);
    const now = new Date().toISOString();

    if (cycle && cycle.status === 'OPEN') {
      this.buzzerLocks.add(cycle.id);
      cycle.status = 'CLOSED';
      cycle.closedAt = now;
    }

    comp.liveState.phase = 'BUZZER_CLOSED';
    comp.liveState.updatedAt = now;
    arenaStore.save();

    const payload = {
      questionId: comp.liveState.currentQuestionId,
      cycleId: cycle?.id ?? null,
      closedBy: actor.userId,
      closedAt: now,
    };
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.BUZZER_CLOSED, payload);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.BUZZER_CLOSED, payload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.BUZZER_CLOSED, payload);

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'BUZZER_CLOSED',
      entityType: 'buzzer_cycle',
      entityId: cycle?.id ?? null,
    });

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  /**
   * 2-Tier Atomic Single-Winner Buzzer Arbitration:
   * Guaranteed at most ONE winner per BuzzerCycle even under simultaneous bursts.
   */
  public handlePlayerBuzz(
    compId: string,
    teamId: string,
    input: { questionId: string; cycleId: string },
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) return { ok: false, outcome: 'REJECTED_CLOSED' as const };
    const team = comp.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, outcome: 'REJECTED_CLOSED' as const };

    const cycle = arenaStore.buzzerCycles.find((c) => c.id === input.cycleId);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const openedMs = cycle ? new Date(cycle.openedAt).getTime() : nowMs;
    const reactionTimeMs = Math.max(0, nowMs - openedMs);

    const recordAttempt = (
      outcome: 'WINNER' | 'LATE' | 'REJECTED_ELIMINATED' | 'REJECTED_LOCKED' | 'REJECTED_CLOSED',
    ) => {
      if (!cycle) return;
      arenaStore.buzzerAttempts.push({
        id: crypto.randomUUID(),
        buzzerCycleId: cycle.id,
        teamId: team.id,
        serverReceivedAt: nowIso,
        reactionTimeMs,
        outcome,
      });
    };

    if (team.isLocked) {
      recordAttempt('REJECTED_LOCKED');
      arenaStore.save();
      return { ok: false, outcome: 'REJECTED_LOCKED' as const };
    }

    const eliminatedIds = comp.liveState.eliminatedTeamIds ?? [];
    if (eliminatedIds.includes(team.id)) {
      recordAttempt('REJECTED_ELIMINATED');
      arenaStore.save();
      return { ok: false, outcome: 'REJECTED_ELIMINATED' as const };
    }

    if (
      !cycle ||
      comp.liveState.isPaused ||
      comp.liveState.currentQuestionId !== input.questionId ||
      comp.liveState.phase !== 'BUZZER_OPEN' ||
      cycle.status !== 'OPEN'
    ) {
      const outcome = cycle?.winnerTeamId ? 'LATE' : 'REJECTED_CLOSED';
      recordAttempt(outcome);
      arenaStore.save();
      return { ok: false, outcome };
    }

    // ATOMIC LOCK GATE (Single-threaded synchronous check-and-set)
    if (this.buzzerLocks.has(cycle.id) || cycle.winnerTeamId !== null) {
      recordAttempt('LATE');
      arenaStore.save();
      return { ok: false, outcome: 'LATE' as const };
    }
    this.buzzerLocks.add(cycle.id);

    // Winner secured! Write-through immediately before broadcasting.
    cycle.status = 'WON';
    cycle.winnerTeamId = team.id;
    cycle.wonAt = nowIso;
    comp.liveState.phase = 'BUZZER_WINNER';
    comp.liveState.updatedAt = nowIso;
    recordAttempt('WINNER');
    arenaStore.save();

    const winnerPayload = {
      questionId: input.questionId,
      cycleId: cycle.id,
      winnerTeamId: team.id,
      winnerTeamName: team.teamName,
      hostStatus: 'WAITING_FOR_ANSWER',
      wonAtServerMs: nowMs,
    };

    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.BUZZER_WINNER, winnerPayload);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.BUZZER_WINNER, winnerPayload);
    this.io?.to(socketRooms.players(comp.id)).emit(SERVER_EVENTS.BUZZER_WINNER, winnerPayload);

    this.broadcastStateSync(comp);
    return { ok: true, outcome: 'WINNER' as const, reactionTimeMs };
  }

  /**
   * Idempotent Referee Judgment (CORRECT / INCORRECT) for Round 2 VERBAL Answer.
   * Guarantees zero double-judgment and zero duplicate score_ledger transactions.
   */
  public judgeBuzzer(
    compId: string,
    input: {
      cycleId: string;
      judgmentResult: 'CORRECT' | 'INCORRECT';
      reason?: string;
      idempotencyKey: string;
    },
    actor: StaffActor,
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');

    // Idempotent replay check
    const existingByKey = arenaStore.buzzerCycles.find(
      (c) => c.judgmentIdempotencyKey === input.idempotencyKey,
    );
    if (existingByKey) {
      return { state: this.buildRefereeState(comp), idempotent: true };
    }

    const cycle = arenaStore.buzzerCycles.find(
      (c) => c.id === input.cycleId && c.competitionId === comp.id,
    );
    if (!cycle) throw new Error('CYCLE_NOT_FOUND');

    // Strict conditional guard: only WON & unjudged cycles can be judged
    if (cycle.status !== 'WON' || cycle.judgmentResult !== null || !cycle.winnerTeamId) {
      throw new Error('ALREADY_JUDGED');
    }

    // Extra DB-level uniqueness check on score_ledger.buzzerCycleId
    const existingLedger = arenaStore.scoreLedger.find(
      (l) => l.buzzerCycleId === cycle.id,
    );
    if (existingLedger) {
      throw new Error('ALREADY_JUDGED');
    }

    const round = this.getCurrentRound(comp);
    const question = this.getCurrentQuestion(comp);
    const team = comp.teams.find((t) => t.id === cycle.winnerTeamId);
    if (!round || !question || !team) throw new Error('INVALID_STATE');

    // Snapshot ranks before scoring for Rank Delta
    const beforeBoard = this.computeLeaderboard(comp);
    const prevRankMap: Record<string, number> = {};
    for (const row of beforeBoard.overallRankings) {
      prevRankMap[row.teamId] = row.rank;
    }

    const nowIso = new Date().toISOString();
    const isCorrect = input.judgmentResult === 'CORRECT';
    let delta = isCorrect
      ? (question.correctPointsOverride ?? round.defaultCorrectPoints)
      : (question.wrongPointsOverride ?? round.defaultWrongPoints);

    const currentBal = arenaStore.scoreLedger
      .filter((l) => l.competitionId === comp.id && l.teamId === team.id)
      .reduce((sum, l) => sum + l.deltaPoints, 0);

    let nextBal = currentBal + delta;
    if (!comp.rankingConfig.allowNegativeTotalScore && nextBal < 0) {
      delta = -currentBal;
      nextBal = 0;
    }

    const ledgerEntry: ScoreLedgerRecord = {
      id: crypto.randomUUID(),
      competitionId: comp.id,
      roundId: round.id,
      competitionQuestionId: question.id,
      buzzerCycleId: cycle.id,
      teamId: team.id,
      entryType: isCorrect ? 'AUTO_CORRECT' : 'AUTO_WRONG',
      deltaPoints: delta,
      balanceAfter: nextBal,
      reason: input.reason?.trim() || null,
      createdBy: actor.userId,
      createdAt: nowIso,
    };

    arenaStore.scoreLedger.push(ledgerEntry);
    team.cachedTotalScore = nextBal;

    cycle.status = isCorrect ? 'JUDGED_CORRECT' : 'JUDGED_INCORRECT';
    cycle.judgmentResult = input.judgmentResult;
    cycle.judgmentReason = input.reason?.trim() || null;
    cycle.judgmentIdempotencyKey = input.idempotencyKey;
    cycle.pointsAwarded = delta;
    cycle.scoreLedgerId = ledgerEntry.id;
    cycle.judgedBy = actor.userId;
    cycle.judgedByName = actor.fullName;
    cycle.judgedAt = nowIso;

    comp.liveState.previousRankMap = prevRankMap;
    comp.liveState.updatedAt = nowIso;

    if (isCorrect) {
      comp.liveState.phase = 'ANSWER_REVEALED';
      question.status = 'REVEALED';
    } else {
      const eliminated = comp.liveState.eliminatedTeamIds ?? [];
      if (!eliminated.includes(team.id)) {
        eliminated.push(team.id);
      }
      comp.liveState.eliminatedTeamIds = eliminated;
      comp.liveState.phase = 'BUZZER_CLOSED';
    }

    arenaStore.save();

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: isCorrect ? 'BUZZER_JUDGED_CORRECT' : 'BUZZER_JUDGED_INCORRECT',
      entityType: 'buzzer_cycle',
      entityId: cycle.id,
      reason: cycle.judgmentReason,
      afterState: {
        teamId: team.id,
        questionId: question.id,
        cycleNumber: cycle.cycleNumber,
        judgmentResult: input.judgmentResult,
        pointsAwarded: delta,
        scoreLedgerId: ledgerEntry.id,
      },
    });

    const judgedPayload = {
      cycleId: cycle.id,
      cycleNumber: cycle.cycleNumber,
      winnerTeamId: team.id,
      winnerTeamName: team.teamName,
      judgmentResult: input.judgmentResult,
      deltaPoints: delta,
      newTotalScore: nextBal,
      judgedAt: nowIso,
    };
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.BUZZER_JUDGED, judgedPayload);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.BUZZER_JUDGED, judgedPayload);
    this.io?.to(socketRooms.team(comp.id, team.id)).emit(SERVER_EVENTS.BUZZER_JUDGED, judgedPayload);

    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.SCORE_UPDATED, {
      teamId: team.id,
      deltaPoints: delta,
      newTotalScore: nextBal,
      entryType: ledgerEntry.entryType,
      cycleId: cycle.id,
    });

    const leaderboard = this.computeLeaderboard(comp);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);

    this.broadcastStateSync(comp);
    return { state: this.buildRefereeState(comp), idempotent: false };
  }

  // ==========================================================================
  // MANUAL SCORE ADJUSTMENT (MANDATORY REASON + APPEND-ONLY LEDGER + AUDIT)
  // ==========================================================================

  public adjustTeamScore(
    compId: string,
    input: { teamId: string; deltaPoints: number; reason: string },
    actor: StaffActor,
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const team = comp.teams.find((t) => t.id === input.teamId);
    if (!team) throw new Error('TEAM_NOT_FOUND');

    const reason = input.reason.trim();
    if (reason.length < 3) throw new Error('REASON_REQUIRED');

    const currentBal = arenaStore.scoreLedger
      .filter((l) => l.competitionId === comp.id && l.teamId === team.id)
      .reduce((sum, l) => sum + l.deltaPoints, 0);

    const nextBal = currentBal + input.deltaPoints;
    const nowIso = new Date().toISOString();

    const ledgerEntry: ScoreLedgerRecord = {
      id: crypto.randomUUID(),
      competitionId: comp.id,
      roundId: comp.liveState.currentRoundId,
      competitionQuestionId: comp.liveState.currentQuestionId,
      buzzerCycleId: null,
      teamId: team.id,
      entryType: 'MANUAL_ADJUSTMENT',
      deltaPoints: input.deltaPoints,
      balanceAfter: nextBal,
      reason,
      createdBy: actor.userId,
      createdAt: nowIso,
    };

    arenaStore.scoreLedger.push(ledgerEntry);
    team.cachedTotalScore = nextBal;
    arenaStore.save();

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'MANUAL_SCORE_ADJUSTED',
      entityType: 'score_ledger',
      entityId: ledgerEntry.id,
      reason,
      beforeState: { teamId: team.id, totalScore: currentBal },
      afterState: { teamId: team.id, deltaPoints: input.deltaPoints, totalScore: nextBal },
    });

    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.SCORE_UPDATED, {
      teamId: team.id,
      deltaPoints: input.deltaPoints,
      newTotalScore: nextBal,
      entryType: 'MANUAL_ADJUSTMENT',
    });

    const leaderboard = this.computeLeaderboard(comp);
    this.io?.to(socketRooms.host(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.LEADERBOARD_UPDATED, leaderboard);

    this.broadcastStateSync(comp);
    return { ledgerEntry, state: this.buildRefereeState(comp) };
  }

  // ==========================================================================
  // M5: 3-TABLE EVENT SEPARATION (ANTI-CHEAT / CONNECTIVITY / SESSION)
  // ==========================================================================

  public logConnectivityEvent(input: {
    competitionId: string;
    teamId: string | null;
    role: 'PLAYER' | 'HOST' | 'REFEREE';
    eventType: ConnectivityEventType;
    socketId?: string | null;
    metadata?: Record<string, unknown> | null;
  }): ConnectivityEventRecord {
    const record: ConnectivityEventRecord = {
      id: crypto.randomUUID(),
      competitionId: input.competitionId,
      teamId: input.teamId,
      role: input.role,
      eventType: input.eventType,
      socketId: input.socketId ?? null,
      metadata: input.metadata ?? null,
      createdAt: new Date().toISOString(),
    };
    arenaStore.connectivityEvents.unshift(record);
    arenaStore.save();

    this.io
      ?.to(socketRooms.referee(input.competitionId))
      .emit(SERVER_EVENTS.CONNECTIVITY_STATUS_CHANGED, record);

    return record;
  }

  public logSessionEvent(input: {
    competitionId: string;
    teamId: string;
    eventType: SessionEventType;
    sessionId?: string | null;
    metadata?: Record<string, unknown> | null;
  }): SessionEventRecord {
    const record: SessionEventRecord = {
      id: crypto.randomUUID(),
      competitionId: input.competitionId,
      teamId: input.teamId,
      eventType: input.eventType,
      sessionId: input.sessionId ?? null,
      metadata: input.metadata ?? null,
      createdAt: new Date().toISOString(),
    };
    arenaStore.sessionEvents.unshift(record);
    arenaStore.save();
    return record;
  }

  public registerHostConnected(compId: string, socketId: string) {
    const comp = this.getCompetition(compId);
    if (!comp) return;
    let set = this.hostSockets.get(compId);
    if (!set) {
      set = new Set();
      this.hostSockets.set(compId, set);
    }
    set.add(socketId);

    this.logConnectivityEvent({
      competitionId: compId,
      teamId: null,
      role: 'HOST',
      eventType: 'HOST_RECONNECTED',
      socketId,
      metadata: { onlineHostCount: set.size },
    });

    this.broadcastStateSync(comp);
  }

  public registerHostDisconnected(compId: string, socketId: string) {
    const comp = this.getCompetition(compId);
    if (!comp) return;
    const set = this.hostSockets.get(compId);
    if (set) {
      set.delete(socketId);
    }
    const remaining = set?.size ?? 0;

    this.logConnectivityEvent({
      competitionId: compId,
      teamId: null,
      role: 'HOST',
      eventType: 'HOST_DISCONNECTED',
      socketId,
      metadata: {
        onlineHostCount: remaining,
        policy: comp.hostDisconnectPolicy,
      },
    });

    // Apply hostDisconnectPolicy when last Host Display drops during LIVE match
    if (
      remaining === 0 &&
      comp.status === 'LIVE' &&
      !comp.liveState.isPaused &&
      comp.hostDisconnectPolicy === 'AUTO_PAUSE'
    ) {
      this.pauseCompetition(
        compId,
        'Host Projector disconnected (AUTO_PAUSE policy)',
      );
      return;
    }

    this.broadcastStateSync(comp);
  }

  public reportFocusEvent(
    compId: string,
    teamId: string,
    input: { eventType: AntiCheatEventType; metadata?: Record<string, unknown> },
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) return { ok: false, error: 'COMPETITION_NOT_FOUND' as const };
    const team = comp.teams.find((t) => t.id === teamId);
    if (!team) return { ok: false, error: 'TEAM_NOT_FOUND' as const };

    const nowIso = new Date().toISOString();
    const strikeLimit = Math.max(
      1,
      arenaStore.data.settings.defaultAntiCheatStrikeLimit || 2,
    );

    // Only escalate during active LIVE match (not WAITING/PAUSED/FINISHED) and when not already locked
    const canEscalate =
      comp.status === 'LIVE' &&
      !comp.liveState.isPaused &&
      !team.isLocked &&
      comp.liveState.phase !== 'WAITING' &&
      comp.liveState.phase !== 'FINISHED';

    if (!canEscalate) {
      const record: AntiCheatEventRecord = {
        id: crypto.randomUUID(),
        competitionId: comp.id,
        teamId: team.id,
        eventType: input.eventType,
        strikeNumber: team.violationCount,
        actionTaken: 'LOGGED_ONLY',
        metadata: input.metadata ?? null,
        createdAt: nowIso,
      };
      arenaStore.antiCheatEvents.unshift(record);
      arenaStore.save();
      this.broadcastStateSync(comp);
      return {
        ok: true,
        actionTaken: 'LOGGED_ONLY' as const,
        strikeNumber: team.violationCount,
        strikeLimit,
      };
    }

    team.violationCount += 1;
    const isLockTriggered = team.violationCount >= strikeLimit;
    const actionTaken: 'WARNING' | 'LOCKED' = isLockTriggered
      ? 'LOCKED'
      : 'WARNING';

    if (isLockTriggered) {
      team.isLocked = true;
      team.lockedAt = nowIso;
      team.lockedReason = `Auto-locked after ${team.violationCount} focus violations (${input.eventType})`;
    }

    const record: AntiCheatEventRecord = {
      id: crypto.randomUUID(),
      competitionId: comp.id,
      teamId: team.id,
      eventType: input.eventType,
      strikeNumber: team.violationCount,
      actionTaken,
      metadata: input.metadata ?? null,
      createdAt: nowIso,
    };
    arenaStore.antiCheatEvents.unshift(record);
    arenaStore.save();

    if (actionTaken === 'WARNING') {
      const warnPayload = {
        teamId: team.id,
        teamCode: team.teamCode,
        teamName: team.teamName,
        eventType: input.eventType,
        strikeNumber: team.violationCount,
        strikeLimit,
        createdAt: nowIso,
      };
      // Strictly Team + Referee only — NEVER Host Display!
      this.io
        ?.to(socketRooms.team(comp.id, team.id))
        .emit(SERVER_EVENTS.ANTI_CHEAT_WARNING, warnPayload);
      this.io
        ?.to(socketRooms.referee(comp.id))
        .emit(SERVER_EVENTS.ANTI_CHEAT_WARNING, warnPayload);
    } else {
      const lockPayload = {
        teamId: team.id,
        teamCode: team.teamCode,
        teamName: team.teamName,
        reason: team.lockedReason,
        strikeNumber: team.violationCount,
        lockedAt: nowIso,
      };
      // Strictly Team + Referee only — NEVER Host Display!
      this.io
        ?.to(socketRooms.team(comp.id, team.id))
        .emit(SERVER_EVENTS.TEAM_LOCKED, lockPayload);
      this.io
        ?.to(socketRooms.referee(comp.id))
        .emit(SERVER_EVENTS.TEAM_LOCKED, lockPayload);
    }

    this.broadcastStateSync(comp);
    return {
      ok: true,
      actionTaken,
      strikeNumber: team.violationCount,
      strikeLimit,
      isLocked: team.isLocked,
    };
  }

  public lockTeam(
    compId: string,
    teamId: string,
    reason: string,
    actor: StaffActor,
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const team = comp.teams.find((t) => t.id === teamId);
    if (!team) throw new Error('TEAM_NOT_FOUND');

    const trimmed = reason.trim();
    if (trimmed.length < 3) throw new Error('REASON_REQUIRED');

    const before = { isLocked: team.isLocked, lockedReason: team.lockedReason ?? null };
    const nowIso = new Date().toISOString();
    team.isLocked = true;
    team.lockedAt = nowIso;
    team.lockedReason = trimmed;
    arenaStore.save();

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'TEAM_LOCKED',
      entityType: 'competition_team',
      entityId: team.id,
      reason: trimmed,
      beforeState: before,
      afterState: { isLocked: true, lockedReason: trimmed },
    });

    const lockPayload = {
      teamId: team.id,
      teamCode: team.teamCode,
      teamName: team.teamName,
      reason: trimmed,
      lockedAt: nowIso,
    };
    this.io?.to(socketRooms.team(comp.id, team.id)).emit(SERVER_EVENTS.TEAM_LOCKED, lockPayload);
    this.io?.to(socketRooms.referee(comp.id)).emit(SERVER_EVENTS.TEAM_LOCKED, lockPayload);

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public unlockTeam(
    compId: string,
    teamId: string,
    reason: string,
    actor: StaffActor,
  ) {
    const comp = this.getCompetition(compId);
    if (!comp) throw new Error('NOT_FOUND');
    const team = comp.teams.find((t) => t.id === teamId);
    if (!team) throw new Error('TEAM_NOT_FOUND');

    const trimmed = reason.trim();
    if (trimmed.length < 3) throw new Error('REASON_REQUIRED');

    const before = {
      isLocked: team.isLocked,
      lockedReason: team.lockedReason ?? null,
      violationCount: team.violationCount,
    };
    const nowIso = new Date().toISOString();
    team.isLocked = false;
    team.lockedAt = null;
    team.lockedReason = null;
    team.violationCount = 0;
    arenaStore.save();

    arenaStore.appendAudit({
      competitionId: comp.id,
      actorUserId: actor.userId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'TEAM_UNLOCKED',
      entityType: 'competition_team',
      entityId: team.id,
      reason: trimmed,
      beforeState: before,
      afterState: { isLocked: false, lockedReason: null, violationCount: 0 },
    });

    const unlockPayload = {
      teamId: team.id,
      teamCode: team.teamCode,
      teamName: team.teamName,
      reason: trimmed,
      unlockedBy: actor.fullName,
      unlockedAt: nowIso,
    };
    this.io
      ?.to(socketRooms.team(comp.id, team.id))
      .emit(SERVER_EVENTS.TEAM_UNLOCKED, unlockPayload);
    this.io
      ?.to(socketRooms.referee(comp.id))
      .emit(SERVER_EVENTS.TEAM_UNLOCKED, unlockPayload);

    this.broadcastStateSync(comp);
    return this.buildRefereeState(comp);
  }

  public buildCompetitionResults(comp: CompetitionRecord) {
    const leaderboard = this.computeLeaderboard(comp);
    const ledger = arenaStore.scoreLedger.filter(
      (l) => l.competitionId === comp.id,
    );
    const answers = arenaStore.playerAnswers.filter(
      (a) => a.competitionId === comp.id,
    );
    const cycles = arenaStore.buzzerCycles.filter(
      (c) => c.competitionId === comp.id,
    );

    const teamBreakdowns = leaderboard.overallRankings.map((row) => {
      const teamAnswers = answers.filter((a) => a.teamId === row.teamId);
      const teamCycles = cycles.filter((c) => c.winnerTeamId === row.teamId);
      const teamLedger = ledger.filter((l) => l.teamId === row.teamId);
      const manualDelta = teamLedger
        .filter((l) => l.entryType === 'MANUAL_ADJUSTMENT')
        .reduce((s, l) => s + l.deltaPoints, 0);

      const wrongAnswers =
        teamAnswers.filter((a) => a.status === 'SUBMITTED' && a.isCorrect === false)
          .length +
        teamCycles.filter((c) => c.judgmentResult === 'INCORRECT').length;
      const unansweredCount = teamAnswers.filter(
        (a) => a.status === 'UNANSWERED',
      ).length;

      return {
        ...row,
        wrongCount: wrongAnswers,
        unansweredCount,
        manualAdjustmentDelta: manualDelta,
      };
    });

    const roundsBreakdown = comp.rounds.map((round) => ({
      id: round.id,
      orderIndex: round.orderIndex,
      title: round.title,
      format: round.format,
      questions: round.questions.map((q) => {
        const qAnswers = answers
          .filter((a) => a.competitionQuestionId === q.id)
          .map((a) => {
            const tm = comp.teams.find((t) => t.id === a.teamId);
            return {
              teamId: a.teamId,
              teamCode: tm?.teamCode ?? '',
              teamName: tm?.teamName ?? '',
              selectedOptionKey: a.selectedOptionKey,
              status: a.status,
              isCorrect: a.isCorrect,
              pointsAwarded: a.pointsAwarded,
              responseTimeMs: a.responseTimeMs,
            };
          });
        const qCycles = cycles
          .filter((c) => c.competitionQuestionId === q.id)
          .sort((a, b) => a.cycleNumber - b.cycleNumber)
          .map((c) => {
            const wt = c.winnerTeamId
              ? comp.teams.find((t) => t.id === c.winnerTeamId)
              : null;
            return {
              id: c.id,
              cycleNumber: c.cycleNumber,
              status: c.status,
              winnerTeamCode: wt?.teamCode ?? null,
              winnerTeamName: wt?.teamName ?? null,
              judgmentResult: c.judgmentResult,
              judgmentReason: c.judgmentReason,
              pointsAwarded: c.pointsAwarded,
              judgedByName: c.judgedByName,
              judgedAt: c.judgedAt,
            };
          });

        return {
          id: q.id,
          questionNumber: q.orderIndex + 1,
          snapshotPrompt: q.snapshotPrompt,
          snapshotCorrectKey: q.snapshotCorrectKey,
          snapshotReferenceAnswer: q.snapshotReferenceAnswer,
          status: q.status,
          answers: qAnswers,
          buzzerCycles: qCycles,
        };
      }),
    }));

    const manualAdjustments = ledger
      .filter((l) => l.entryType === 'MANUAL_ADJUSTMENT')
      .map((l) => {
        const tm = comp.teams.find((t) => t.id === l.teamId);
        const actor = l.createdBy ? arenaStore.getUserById(l.createdBy) : null;
        return {
          id: l.id,
          teamId: l.teamId,
          teamCode: tm?.teamCode ?? '',
          teamName: tm?.teamName ?? '',
          deltaPoints: l.deltaPoints,
          balanceAfter: l.balanceAfter,
          reason: l.reason,
          actorName: actor?.fullName ?? 'Staff',
          createdAt: l.createdAt,
        };
      });

    const event = arenaStore.data.events.find((e) => e.id === comp.eventId);

    return {
      competition: {
        id: comp.id,
        title: comp.title,
        code: comp.code,
        status: comp.status,
        eventTitle: event?.title ?? '',
        startedAt: comp.startedAt,
        finishedAt: comp.finishedAt,
      },
      rounds: comp.rounds.map((r) => ({
        id: r.id,
        orderIndex: r.orderIndex,
        title: r.title,
        format: r.format,
      })),
      rankings: teamBreakdowns,
      roundsBreakdown,
      manualAdjustments,
      telemetryCounts: {
        antiCheatEvents: arenaStore.antiCheatEvents.filter(
          (e) => e.competitionId === comp.id,
        ).length,
        connectivityEvents: arenaStore.connectivityEvents.filter(
          (e) => e.competitionId === comp.id,
        ).length,
        sessionEvents: arenaStore.sessionEvents.filter(
          (e) => e.competitionId === comp.id,
        ).length,
      },
    };
  }
}

export const liveEngine = new LiveCompetitionEngine();
