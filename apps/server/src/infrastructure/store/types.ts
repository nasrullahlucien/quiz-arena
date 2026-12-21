import type {
  AntiCheatEventType,
  BuzzerAttemptOutcome,
  BuzzerCycleStatus,
  BuzzerJudgmentResult,
  CompetitionJoinMode,
  CompetitionStatus,
  ConnectivityEventType,
  EventStatus,
  HostDisconnectPolicy,
  LivePhase,
  MobileOptionDisplayMode,
  QuestionDifficulty,
  QuestionType,
  RoleCode,
  RoundFormat,
  ScoreEntryType,
  SessionEventType,
} from '@quiz-arena/shared';

export interface StaffUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  roles: RoleCode[];
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EventRecord {
  id: string;
  title: string;
  description: string;
  organizer: string;
  startDate: string | null;
  endDate: string | null;
  status: EventStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string;
  colorTag: string;
}

export interface QuestionOptionRecord {
  id: string;
  optionKey: string;
  optionText: string;
  mediaUrl: string | null;
  isCorrect: boolean;
  orderIndex: number;
}

export interface QuestionBankRecord {
  id: string;
  subjectId: string;
  difficulty: QuestionDifficulty;
  questionType: QuestionType;
  promptText: string;
  mediaUrl: string | null;
  explanation: string;
  referenceAnswerText: string;
  tags: string[];
  isArchived: boolean;
  options: QuestionOptionRecord[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionSetRecord {
  id: string;
  title: string;
  description: string;
  subjectId: string | null;
  questionIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SnapshotOption {
  key: string;
  text: string;
  mediaUrl: string | null;
}

export interface CompetitionQuestionSnapshot {
  id: string;
  roundId: string;
  sourceQuestionId: string | null;
  orderIndex: number;
  selectionMode: 'MANUAL' | 'SET' | 'RANDOM';
  snapshotPrompt: string;
  snapshotMediaUrl: string | null;
  snapshotQuestionType: QuestionType;
  snapshotOptions: SnapshotOption[];
  snapshotCorrectKey: string | null;
  snapshotReferenceAnswer: string | null;
  snapshotExplanation: string | null;
  timeLimitSecOverride: number | null;
  correctPointsOverride: number | null;
  wrongPointsOverride: number | null;
  unansweredPointsOverride: number | null;
  bonusPointsOverride: number | null;
  status: 'PENDING' | 'DISPLAYED' | 'ACTIVE' | 'REVEALED' | 'COMPLETED';
}

export interface CompetitionRoundRecord {
  id: string;
  competitionId: string;
  orderIndex: number;
  title: string;
  format: RoundFormat;
  mobileOptionDisplayMode: MobileOptionDisplayMode;
  defaultTimeLimitSec: number;
  usePerQuestionTimer: boolean;
  defaultCorrectPoints: number;
  defaultWrongPoints: number;
  defaultUnansweredPoints: number;
  defaultBonusPoints: number;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED';
  questions: CompetitionQuestionSnapshot[];
}

export interface CompetitionTeamRecord {
  id: string;
  competitionId: string;
  teamCode: string;
  teamName: string;
  institution: string;
  joinPin: string;
  isLocked: boolean;
  lockedAt?: string | null;
  lockedReason?: string | null;
  violationCount: number;
  cachedTotalScore: number;
  status: 'REGISTERED' | 'ACTIVE' | 'DISQUALIFIED';
  createdAt: string;
}

export interface TeamSessionRecord {
  id: string;
  competitionId: string;
  teamId: string;
  sessionToken: string;
  socketId: string | null;
  isActive: boolean;
  isOnline: boolean;
  connectedAt: string;
  lastSeenAt: string;
  disconnectedAt: string | null;
}

export interface PlayerAnswerRecord {
  id: string;
  competitionId: string;
  roundId: string;
  competitionQuestionId: string;
  teamId: string;
  selectedOptionKey: string | null;
  status: 'SUBMITTED' | 'UNANSWERED';
  isCorrect: boolean | null;
  serverReceivedAt: string;
  responseTimeMs: number | null;
  clientRequestId: string;
  pointsAwarded: number | null;
}

export interface ScoreLedgerRecord {
  id: string;
  competitionId: string;
  roundId: string | null;
  competitionQuestionId: string | null;
  buzzerCycleId: string | null;
  teamId: string;
  entryType: ScoreEntryType;
  deltaPoints: number;
  balanceAfter: number;
  reason: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface BuzzerCycleRecord {
  id: string;
  competitionId: string;
  competitionQuestionId: string;
  cycleNumber: number;
  status: BuzzerCycleStatus;
  openedBy: string;
  openedAt: string;
  closedAt: string | null;
  winnerTeamId: string | null;
  wonAt: string | null;
  judgmentResult: BuzzerJudgmentResult | null;
  judgmentReason: string | null;
  judgmentIdempotencyKey: string | null;
  pointsAwarded: number | null;
  scoreLedgerId: string | null;
  judgedBy: string | null;
  judgedByName: string | null;
  judgedAt: string | null;
}

export interface BuzzerAttemptRecord {
  id: string;
  buzzerCycleId: string;
  teamId: string;
  serverReceivedAt: string;
  reactionTimeMs: number;
  outcome: BuzzerAttemptOutcome;
}

export interface CompetitionRefereeRecord {
  id: string;
  competitionId: string;
  userId: string;
  canAdjustScore: boolean;
  canUnlockTeam: boolean;
  assignedBy: string;
  createdAt: string;
}

export interface CompetitionLiveStateRecord {
  competitionId: string;
  currentRoundId: string | null;
  currentQuestionId: string | null;
  currentBuzzerCycleId?: string | null;
  activeMobileOptionDisplayMode: MobileOptionDisplayMode | null;
  phase: LivePhase;
  isPaused: boolean;
  pausedAt?: string | null;
  pauseReason?: string | null;
  timerStartedAt?: string | null;
  timerEndsAt?: string | null;
  timerRemainingMs?: number | null;
  eliminatedTeamIds?: string[];
  previousRankMap?: Record<string, number>;
  stateVersion?: number;
  updatedAt: string;
}

export interface CompetitionRecord {
  id: string;
  eventId: string;
  title: string;
  code: string;
  joinMode?: CompetitionJoinMode;
  status: CompetitionStatus;
  hostDisconnectPolicy: HostDisconnectPolicy;
  rankingConfig: {
    allowNegativeTotalScore: boolean;
    showLiveLeaderboardToPlayers: boolean;
    tieBreakers: string[];
  };
  startedAt: string | null;
  finishedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  rounds: CompetitionRoundRecord[];
  teams: CompetitionTeamRecord[];
  referees: CompetitionRefereeRecord[];
  liveState: CompetitionLiveStateRecord;
}

export interface AntiCheatEventRecord {
  id: string;
  competitionId: string;
  teamId: string;
  eventType: AntiCheatEventType;
  strikeNumber: number;
  actionTaken: 'WARNING' | 'LOCKED' | 'LOGGED_ONLY';
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ConnectivityEventRecord {
  id: string;
  competitionId: string;
  teamId: string | null;
  role: 'PLAYER' | 'HOST' | 'REFEREE';
  eventType: ConnectivityEventType;
  socketId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface SessionEventRecord {
  id: string;
  competitionId: string;
  teamId: string;
  eventType: SessionEventType;
  sessionId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  competitionId: string | null;
  actorUserId: string;
  actorName: string;
  actorRole: RoleCode;
  action: string;
  entityType: string;
  entityId: string | null;
  reason: string | null;
  beforeState: unknown;
  afterState: unknown;
  createdAt: string;
}

export interface SystemSettingsRecord {
  organizationName: string;
  defaultHostDisconnectPolicy: HostDisconnectPolicy;
  defaultAntiCheatStrikeLimit: number;
  defaultLocale: 'th' | 'en';
  updatedAt: string;
}

export interface StoreDatabase {
  users: StaffUserRecord[];
  events: EventRecord[];
  subjects: SubjectRecord[];
  questions: QuestionBankRecord[];
  questionSets: QuestionSetRecord[];
  competitions: CompetitionRecord[];
  teamSessions?: TeamSessionRecord[];
  playerAnswers?: PlayerAnswerRecord[];
  scoreLedger?: ScoreLedgerRecord[];
  buzzerCycles?: BuzzerCycleRecord[];
  buzzerAttempts?: BuzzerAttemptRecord[];
  antiCheatEvents?: AntiCheatEventRecord[];
  connectivityEvents?: ConnectivityEventRecord[];
  sessionEvents?: SessionEventRecord[];
  auditLogs: AuditLogRecord[];
  settings: SystemSettingsRecord;
}
