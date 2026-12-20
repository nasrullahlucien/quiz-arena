/**
 * Canonical Real-Time Event Contract
 * Matches docs/02-system-architecture.md (Revision Round 3)
 */

export const CLIENT_COMMANDS = {
  PLAYER_SUBMIT_ANSWER: 'player:submit_answer',
  PLAYER_BUZZ: 'player:buzz',
  PLAYER_REPORT_FOCUS_EVENT: 'player:report_focus_event',
  REFEREE_JUDGE_BUZZER: 'referee:judge_buzzer',
} as const;

export const SERVER_EVENTS = {
  // 17 Core Competition Events
  COMPETITION_STARTED: 'competition:started',
  COMPETITION_PAUSED: 'competition:paused',
  COMPETITION_RESUMED: 'competition:resumed',
  QUESTION_DISPLAYED: 'question:displayed',
  TIMER_STARTED: 'timer:started',
  TIMER_FINISHED: 'timer:finished',
  ANSWER_SUBMITTED: 'answer:submitted',
  ANSWER_REVEALED: 'answer:revealed',
  BUZZER_OPENED: 'buzzer:opened',
  BUZZER_CLOSED: 'buzzer:closed',
  BUZZER_WINNER: 'buzzer:winner',
  BUZZER_REOPENED: 'buzzer:reopened',
  SCORE_UPDATED: 'score:updated',
  LEADERBOARD_UPDATED: 'leaderboard:updated',
  TEAM_LOCKED: 'team:locked',
  TEAM_UNLOCKED: 'team:unlocked',
  TEAM_RECONNECTED: 'team:reconnected',

  // Supplementary Support Events
  STATE_SYNC: 'state:sync',
  BUZZER_JUDGED: 'buzzer:judged',
  ANTI_CHEAT_WARNING: 'anti_cheat:warning',
  CONNECTIVITY_STATUS_CHANGED: 'connectivity:status_changed',
} as const;

export const socketRooms = {
  referee: (competitionId: string) => `comp:${competitionId}:referee`,
  host: (competitionId: string) => `comp:${competitionId}:host`,
  players: (competitionId: string) => `comp:${competitionId}:players`,
  team: (competitionId: string, teamId: string) =>
    `comp:${competitionId}:team:${teamId}`,
} as const;
