export const ROLE_CODES = ['SUPER_ADMIN', 'ADMIN', 'REFEREE'] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export const COMPETITION_STATUSES = [
  'DRAFT',
  'READY',
  'LIVE',
  'PAUSED',
  'FINISHED',
] as const;
export type CompetitionStatus = (typeof COMPETITION_STATUSES)[number];

export const COMPETITION_JOIN_MODES = ['OPEN', 'PRE_REGISTERED'] as const;
export type CompetitionJoinMode = (typeof COMPETITION_JOIN_MODES)[number];

export const ROUND_FORMATS = ['SIMULTANEOUS_QUIZ', 'BUZZER_BATTLE'] as const;
export type RoundFormat = (typeof ROUND_FORMATS)[number];

export const MOBILE_OPTION_DISPLAY_MODES = [
  'LETTER_ONLY',
  'LETTER_AND_TEXT',
] as const;
export type MobileOptionDisplayMode =
  (typeof MOBILE_OPTION_DISPLAY_MODES)[number];

export const LIVE_PHASES = [
  'WAITING',
  'ROUND_INTRO',
  'QUESTION_DISPLAYED',
  'TIMER_RUNNING',
  'TIMER_FINISHED',
  'BUZZER_OPEN',
  'BUZZER_WINNER',
  'BUZZER_CLOSED',
  'ANSWER_REVEALED',
  'LEADERBOARD',
  'FINISHED',
] as const;
export type LivePhase = (typeof LIVE_PHASES)[number];

export const QUESTION_DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export const QUESTION_TYPES = ['MULTIPLE_CHOICE', 'SHORT_ANSWER'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const BUZZER_CYCLE_STATUSES = [
  'OPEN',
  'WON',
  'JUDGED_CORRECT',
  'JUDGED_INCORRECT',
  'CLOSED',
] as const;
export type BuzzerCycleStatus = (typeof BUZZER_CYCLE_STATUSES)[number];

export const BUZZER_JUDGMENT_RESULTS = ['CORRECT', 'INCORRECT'] as const;
export type BuzzerJudgmentResult = (typeof BUZZER_JUDGMENT_RESULTS)[number];

export const BUZZER_ATTEMPT_OUTCOMES = [
  'WINNER',
  'LATE',
  'REJECTED_ELIMINATED',
  'REJECTED_LOCKED',
  'REJECTED_CLOSED',
] as const;
export type BuzzerAttemptOutcome = (typeof BUZZER_ATTEMPT_OUTCOMES)[number];

export const SCORE_ENTRY_TYPES = [
  'AUTO_CORRECT',
  'AUTO_WRONG',
  'AUTO_UNANSWERED',
  'BONUS',
  'MANUAL_ADJUSTMENT',
] as const;
export type ScoreEntryType = (typeof SCORE_ENTRY_TYPES)[number];

export const ANTI_CHEAT_EVENT_TYPES = [
  'TAB_HIDDEN',
  'PAGE_HIDE',
  'WINDOW_BLUR',
] as const;
export type AntiCheatEventType = (typeof ANTI_CHEAT_EVENT_TYPES)[number];

export const CONNECTIVITY_EVENT_TYPES = [
  'SOCKET_DISCONNECTED',
  'SOCKET_RECONNECTED',
  'HOST_DISCONNECTED',
  'HOST_RECONNECTED',
  'HEARTBEAT_TIMEOUT',
] as const;
export type ConnectivityEventType = (typeof CONNECTIVITY_EVENT_TYPES)[number];

export const SESSION_EVENT_TYPES = [
  'SESSION_CREATED',
  'SESSION_RESUMED',
  'DUPLICATE_SESSION_ATTEMPT',
  'SESSION_REVOKED',
  'DEVICE_SWITCHED',
] as const;
export type SessionEventType = (typeof SESSION_EVENT_TYPES)[number];

export const LOCALES = ['th', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
