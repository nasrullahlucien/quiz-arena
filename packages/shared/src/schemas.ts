import { z } from 'zod';
import {
  ANTI_CHEAT_EVENT_TYPES,
  BUZZER_JUDGMENT_RESULTS,
  COMPETITION_JOIN_MODES,
  COMPETITION_STATUSES,
  MOBILE_OPTION_DISPLAY_MODES,
  QUESTION_DIFFICULTIES,
  QUESTION_TYPES,
  ROLE_CODES,
  ROUND_FORMATS,
} from './enums.js';

// ============================================================================
// AUTH & USERS
// ============================================================================

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email format'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const createUserSchema = z.object({
  email: z.string().trim().email('Invalid email format'),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  roles: z.array(z.enum(ROLE_CODES)).min(1, 'At least one role is required'),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  isActive: z.boolean().optional(),
  roles: z.array(z.enum(ROLE_CODES)).min(1).optional(),
});

// ============================================================================
// EVENTS
// ============================================================================

export const EVENT_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const createEventSchema = z.object({
  title: z.string().trim().min(2, 'Event title is required').max(160),
  description: z.string().trim().max(2000).optional().default(''),
  organizer: z.string().trim().max(160).optional().default(''),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  status: z.enum(EVENT_STATUSES).default('DRAFT'),
});

export const updateEventSchema = createEventSchema.partial();

// ============================================================================
// QUESTION BANK & QUESTION SETS
// ============================================================================

export const questionOptionInputSchema = z.object({
  optionKey: z.string().trim().min(1).max(4),
  optionText: z.string().trim().min(1, 'Option text is required').max(2000),
  mediaUrl: z.string().trim().url().optional().nullable().or(z.literal('')),
  isCorrect: z.boolean().default(false),
  orderIndex: z.number().int().min(0),
});

export const createQuestionSchema = z
  .object({
    subjectId: z.string().min(1, 'Subject is required'),
    difficulty: z.enum(QUESTION_DIFFICULTIES).default('MEDIUM'),
    questionType: z.enum(QUESTION_TYPES).default('MULTIPLE_CHOICE'),
    promptText: z.string().trim().min(3, 'Question prompt is required').max(5000),
    mediaUrl: z.string().trim().url().optional().nullable().or(z.literal('')),
    explanation: z.string().trim().max(3000).optional().default(''),
    referenceAnswerText: z.string().trim().max(2000).optional().default(''),
    tags: z.array(z.string().trim().min(1).max(40)).default([]),
    options: z.array(questionOptionInputSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.questionType === 'MULTIPLE_CHOICE') {
      if (val.options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Multiple choice questions require at least 2 options',
          path: ['options'],
        });
      }
      const correctCount = val.options.filter((o) => o.isCorrect).length;
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Multiple choice questions must have exactly 1 correct option',
          path: ['options'],
        });
      }
    } else if (!val.referenceAnswerText?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Short answer questions require a reference answer',
        path: ['referenceAnswerText'],
      });
    }
  });

export const bulkQuestionActionSchema = z.object({
  questionIds: z.array(z.string().min(1)).min(1),
  action: z.enum(['ARCHIVE', 'UNARCHIVE', 'ADD_TO_SET', 'ADD_TO_ROUND']),
  targetSetId: z.string().optional(),
  targetCompetitionId: z.string().optional(),
  targetRoundId: z.string().optional(),
});

export const createQuestionSetSchema = z.object({
  title: z.string().trim().min(2, 'Set title is required').max(160),
  description: z.string().trim().max(1000).optional().default(''),
  subjectId: z.string().optional().nullable(),
  questionIds: z.array(z.string().min(1)).default([]),
});

export const updateQuestionSetSchema = createQuestionSetSchema.partial();

// ============================================================================
// COMPETITIONS, 5-STEP WIZARD, ROUNDS, SNAPSHOTS, TEAMS & REFEREES
// ============================================================================

export const HOST_DISCONNECT_POLICIES = ['AUTO_PAUSE', 'NOTIFY_ONLY'] as const;
export type HostDisconnectPolicy = (typeof HOST_DISCONNECT_POLICIES)[number];

export const questionOverrideInputSchema = z.object({
  sourceQuestionId: z.string().min(1),
  selectionMode: z.enum(['MANUAL', 'SET', 'RANDOM']).default('MANUAL'),
  timeLimitSecOverride: z.number().int().min(5).max(600).optional().nullable(),
  correctPointsOverride: z.number().finite().optional().nullable(),
  wrongPointsOverride: z.number().finite().optional().nullable(),
  unansweredPointsOverride: z.number().finite().optional().nullable(),
  bonusPointsOverride: z.number().finite().optional().nullable(),
});

export const randomSelectionRuleSchema = z.object({
  subjectId: z.string().optional().nullable(),
  difficulty: z.enum(QUESTION_DIFFICULTIES).optional().nullable(),
  questionType: z.enum(QUESTION_TYPES).optional().nullable(),
  count: z.number().int().min(1).max(100),
});

export const wizardRoundInputSchema = z.object({
  title: z.string().trim().min(2, 'Round title is required').max(120),
  format: z.enum(ROUND_FORMATS),
  mobileOptionDisplayMode: z.enum(MOBILE_OPTION_DISPLAY_MODES).default('LETTER_ONLY'),
  defaultTimeLimitSec: z.number().int().min(5).max(600).default(30),
  usePerQuestionTimer: z.boolean().default(false),
  defaultCorrectPoints: z.number().finite().default(10),
  defaultWrongPoints: z.number().finite().default(0),
  defaultUnansweredPoints: z.number().finite().default(0),
  defaultBonusPoints: z.number().finite().default(0),
  selectedQuestions: z.array(questionOverrideInputSchema).default([]),
  questionSetIds: z.array(z.string().min(1)).default([]),
  randomRule: randomSelectionRuleSchema.optional().nullable(),
});

export const createCompetitionWizardSchema = z.object({
  eventId: z.string().min(1, 'Event is required'),
  title: z.string().trim().min(2, 'Competition title is required').max(160),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,12}$/, 'Code must be 4-12 uppercase letters/digits')
    .optional(),
  joinMode: z.enum(COMPETITION_JOIN_MODES).default('OPEN'),
  hostDisconnectPolicy: z.enum(HOST_DISCONNECT_POLICIES).default('AUTO_PAUSE'),
  rankingConfig: z
    .object({
      allowNegativeTotalScore: z.boolean().default(true),
      showLiveLeaderboardToPlayers: z.boolean().default(false),
      tieBreakers: z
        .array(z.string())
        .default(['TOTAL_SCORE_DESC', 'CORRECT_COUNT_DESC', 'AVG_RESPONSE_TIME_ASC']),
    })
    .default({}),
  status: z.enum(['DRAFT', 'READY']).default('DRAFT'),
  rounds: z.array(wizardRoundInputSchema).min(1, 'At least one round is required'),
});

export const updateCompetitionStatusSchema = z.object({
  status: z.enum(COMPETITION_STATUSES),
});

export const updateCompetitionJoinModeSchema = z.object({
  joinMode: z.enum(COMPETITION_JOIN_MODES),
});

export const updateRoundConfigSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  mobileOptionDisplayMode: z.enum(MOBILE_OPTION_DISPLAY_MODES).optional(),
  defaultTimeLimitSec: z.number().int().min(5).max(600).optional(),
  usePerQuestionTimer: z.boolean().optional(),
  defaultCorrectPoints: z.number().finite().optional(),
  defaultWrongPoints: z.number().finite().optional(),
  defaultUnansweredPoints: z.number().finite().optional(),
  defaultBonusPoints: z.number().finite().optional(),
});

export const updateCompetitionQuestionOverrideSchema = z.object({
  timeLimitSecOverride: z.number().int().min(5).max(600).optional().nullable(),
  correctPointsOverride: z.number().finite().optional().nullable(),
  wrongPointsOverride: z.number().finite().optional().nullable(),
  unansweredPointsOverride: z.number().finite().optional().nullable(),
  bonusPointsOverride: z.number().finite().optional().nullable(),
});

export const createTeamSchema = z.object({
  teamCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,16}$/, 'Team code must be 2-16 letters/digits'),
  teamName: z.string().trim().min(2, 'Team name is required').max(120),
  institution: z.string().trim().max(160).optional().default(''),
  joinPin: z.string().trim().min(4).max(12).optional(),
});

export const assignRefereeSchema = z.object({
  userId: z.string().min(1, 'Referee user is required'),
  canAdjustScore: z.boolean().default(false),
  canUnlockTeam: z.boolean().default(true),
});

export const updateSystemSettingsSchema = z.object({
  organizationName: z.string().trim().min(2).max(160),
  defaultHostDisconnectPolicy: z.enum(HOST_DISCONNECT_POLICIES),
  defaultAntiCheatStrikeLimit: z.number().int().min(1).max(5),
  defaultLocale: z.enum(['th', 'en']),
});

// ============================================================================
// REAL-TIME LIVE COMMANDS (M3 / M4)
// ============================================================================

export const playerSubmitAnswerSchema = z.object({
  questionId: z.string().uuid(),
  optionKey: z.string().min(1).max(4),
  clientRequestId: z.string().uuid(),
});

export const playerBuzzSchema = z.object({
  questionId: z.string().uuid(),
  cycleId: z.string().uuid(),
});

export const playerFocusEventSchema = z.object({
  eventType: z.enum(ANTI_CHEAT_EVENT_TYPES),
  metadata: z.record(z.unknown()).optional(),
});

export const refereeJudgeBuzzerSchema = z.object({
  cycleId: z.string().uuid(),
  judgmentResult: z.enum(BUZZER_JUDGMENT_RESULTS),
  reason: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().uuid(),
});

export const manualScoreAdjustmentSchema = z.object({
  teamId: z.string().uuid(),
  deltaPoints: z.number().finite().refine((val) => val !== 0, {
    message: 'Delta points must not be zero',
  }),
  reason: z.string().trim().min(3, 'Reason is required for score adjustment').max(500),
});

export const teamUnlockSchema = z.object({
  teamId: z.string().uuid(),
  reason: z.string().trim().min(3, 'Reason is required to unlock team').max(500),
});

export const updateMobileOptionDisplaySchema = z.object({
  mobileOptionDisplayMode: z.enum(MOBILE_OPTION_DISPLAY_MODES),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type BulkQuestionActionInput = z.infer<typeof bulkQuestionActionSchema>;
export type CreateQuestionSetInput = z.infer<typeof createQuestionSetSchema>;
export type CreateCompetitionWizardInput = z.infer<typeof createCompetitionWizardSchema>;
export type UpdateCompetitionJoinModeInput = z.infer<
  typeof updateCompetitionJoinModeSchema
>;
export type UpdateRoundConfigInput = z.infer<typeof updateRoundConfigSchema>;
export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type AssignRefereeInput = z.infer<typeof assignRefereeSchema>;
export type UpdateSystemSettingsInput = z.infer<typeof updateSystemSettingsSchema>;
export type PlayerSubmitAnswerInput = z.infer<typeof playerSubmitAnswerSchema>;
export type PlayerBuzzInput = z.infer<typeof playerBuzzSchema>;
export type PlayerFocusEventInput = z.infer<typeof playerFocusEventSchema>;
export type RefereeJudgeBuzzerInput = z.infer<typeof refereeJudgeBuzzerSchema>;
export type ManualScoreAdjustmentInput = z.infer<typeof manualScoreAdjustmentSchema>;
export type TeamUnlockInput = z.infer<typeof teamUnlockSchema>;
export type UpdateMobileOptionDisplayInput = z.infer<
  typeof updateMobileOptionDisplaySchema
>;
