import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import type { RoleCode } from '@quiz-arena/shared';
import { hashPassword } from '../../auth/crypto.js';
import type {
  AuditLogRecord,
  CompetitionQuestionSnapshot,
  QuestionBankRecord,
  StoreDatabase,
} from './types.js';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'dev-store.json');

function createInitialSeed(): StoreDatabase {
  const now = new Date().toISOString();
  const superAdminId = crypto.randomUUID();
  const adminId = crypto.randomUUID();
  const refereeId = crypto.randomUUID();

  const subjPhys = crypto.randomUUID();
  const subjMath = crypto.randomUUID();
  const subjChem = crypto.randomUUID();
  const subjBio = crypto.randomUUID();
  const subjCS = crypto.randomUUID();
  const subjAstro = crypto.randomUUID();
  const subjGen = crypto.randomUUID();

  const starterEventId = crypto.randomUUID();

  return {
    users: [
      {
        id: superAdminId,
        email: 'superadmin@quizarena.local',
        passwordHash: hashPassword('quizarena123'),
        fullName: 'Super Admin',
        roles: ['SUPER_ADMIN', 'ADMIN', 'REFEREE'],
        isActive: true,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: adminId,
        email: 'admin@quizarena.local',
        passwordHash: hashPassword('quizarena123'),
        fullName: 'Competition Admin',
        roles: ['ADMIN'],
        isActive: true,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: refereeId,
        email: 'referee@quizarena.local',
        passwordHash: hashPassword('quizarena123'),
        fullName: 'Head Referee',
        roles: ['REFEREE'],
        isActive: true,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    subjects: [
      { id: subjPhys, name: 'Physics / ฟิสิกส์', code: 'PHYS', colorTag: '#3985E8' },
      { id: subjMath, name: 'Mathematics / คณิตศาสตร์', code: 'MATH', colorTag: '#8B7CF6' },
      { id: subjChem, name: 'Chemistry / เคมี', code: 'CHEM', colorTag: '#20C997' },
      { id: subjBio, name: 'Biology / ชีววิทยา', code: 'BIO', colorTag: '#F5B942' },
      { id: subjCS, name: 'Computer Science / วิทยาการคอมพิวเตอร์', code: 'CS', colorTag: '#EF5350' },
      { id: subjAstro, name: 'Earth & Astronomy / โลก ดาราศาสตร์ และอวกาศ', code: 'ASTRO', colorTag: '#0EA5E9' },
      { id: subjGen, name: 'General Academic / ความรู้ทั่วไป', code: 'GEN', colorTag: '#64748B' },
    ],
    events: [
      {
        id: starterEventId,
        title: 'BIS TALENTS ครั้งที่ 17 (2026)',
        description: '“ONE STAGE, ENDLESS TALENTS — หนึ่งเวที หลากหลายศักยภาพ” การแข่งขันตอบปัญหาทางวิชาการ',
        organizer: 'โรงเรียนอิสลามบาเจาะวิทยา (Bachok Islamic School — BIS)',
        startDate: '2026-12-23T08:30:00.000Z',
        endDate: '2026-12-24T17:00:00.000Z',
        status: 'ACTIVE',
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
    ],
    questions: [],
    questionSets: [],
    competitions: [],
    auditLogs: [
      {
        id: crypto.randomUUID(),
        competitionId: null,
        actorUserId: superAdminId,
        actorName: 'Super Admin',
        actorRole: 'SUPER_ADMIN',
        action: 'SYSTEM_INITIALIZED',
        entityType: 'system',
        entityId: null,
        reason: 'Clean initial seed ready for BIS TALENTS 17 (2026)',
        beforeState: null,
        afterState: null,
        createdAt: now,
      },
    ],
    settings: {
      organizationName: 'โรงเรียนอิสลามบาเจาะวิทยา อำเภอบันนังสตา จังหวัดยะลา (BIS)',
      defaultHostDisconnectPolicy: 'AUTO_PAUSE',
      defaultAntiCheatStrikeLimit: 2,
      defaultLocale: 'th',
      updatedAt: now,
    },
  };
}

class LocalFileArenaStore {
  private db: StoreDatabase;
  private prisma: PrismaClient | null = null;
  private pgReady = false;
  private pgWriteChain: Promise<void> = Promise.resolve();

  constructor() {
    this.db = this.load();
  }

  public get storageMode(): 'postgresql-persistent' | 'local-file-store' {
    return this.pgReady ? 'postgresql-persistent' : 'local-file-store';
  }

  public async initPersistence(): Promise<void> {
    const dbUrl = process.env.DATABASE_URL?.trim();
    if (!dbUrl) return;

    try {
      this.prisma = new PrismaClient();
      await this.prisma.$connect();
      await this.prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS arena_store_snapshot (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      const rows = await this.prisma.$queryRawUnsafe<Array<{ payload: StoreDatabase }>>(
        `SELECT payload FROM arena_store_snapshot WHERE id = 'primary' LIMIT 1`,
      );

      if (rows[0]?.payload) {
        const loaded = rows[0].payload;
        loaded.teamSessions ??= [];
        loaded.playerAnswers ??= [];
        loaded.scoreLedger ??= [];
        loaded.buzzerCycles ??= [];
        loaded.buzzerAttempts ??= [];
        loaded.antiCheatEvents ??= [];
        loaded.connectivityEvents ??= [];
        loaded.sessionEvents ??= [];
        for (const c of loaded.competitions) {
          c.joinMode ??= c.teams.length === 0 ? 'OPEN' : 'PRE_REGISTERED';
        }
        this.db = loaded;
        console.log('[Store] Loaded persistent state from PostgreSQL');
      } else {
        await this.prisma.$executeRawUnsafe(
          `INSERT INTO arena_store_snapshot (id, payload, updated_at) VALUES ('primary', $1::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          JSON.stringify(this.db),
        );
        console.log('[Store] Initialized fresh clean state in PostgreSQL');
      }
      this.pgReady = true;
    } catch (err) {
      console.error('[Store] PostgreSQL persistence failed, falling back to local file store:', err);
      this.pgReady = false;
    }
  }

  private schedulePgPersist(serialized: string): void {
    if (!this.pgReady || !this.prisma) return;
    const client = this.prisma;
    this.pgWriteChain = this.pgWriteChain
      .then(async () => {
        await client.$executeRawUnsafe(
          `INSERT INTO arena_store_snapshot (id, payload, updated_at) VALUES ('primary', $1::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          serialized,
        );
      })
      .catch((err) => {
        console.error('[Store] PostgreSQL snapshot save error:', err);
      });
  }

  private load(): StoreDatabase {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw) as StoreDatabase;
        parsed.teamSessions ??= [];
        parsed.playerAnswers ??= [];
        parsed.scoreLedger ??= [];
        parsed.buzzerCycles ??= [];
        parsed.buzzerAttempts ??= [];
        parsed.antiCheatEvents ??= [];
        parsed.connectivityEvents ??= [];
        parsed.sessionEvents ??= [];
        for (const c of parsed.competitions) {
          c.joinMode ??= c.teams.length === 0 ? 'OPEN' : 'PRE_REGISTERED';
        }
        return parsed;
      }
    } catch (err) {
      console.warn('Could not read existing dev-store.json, creating fresh seed:', err);
    }
    const seeded = createInitialSeed();
    seeded.teamSessions = [];
    seeded.playerAnswers = [];
    seeded.scoreLedger = [];
    seeded.buzzerCycles = [];
    seeded.buzzerAttempts = [];
    seeded.antiCheatEvents = [];
    seeded.connectivityEvents = [];
    seeded.sessionEvents = [];
    this.persist(seeded);
    return seeded;
  }

  private persist(data: StoreDatabase = this.db): void {
    const serialized = JSON.stringify(data);
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.warn('[Store] Local file write warning:', err);
    }
    this.schedulePgPersist(serialized);
  }

  public get teamSessions() {
    this.db.teamSessions ??= [];
    return this.db.teamSessions;
  }

  public get playerAnswers() {
    this.db.playerAnswers ??= [];
    return this.db.playerAnswers;
  }

  public get scoreLedger() {
    this.db.scoreLedger ??= [];
    return this.db.scoreLedger;
  }

  public get buzzerCycles() {
    this.db.buzzerCycles ??= [];
    return this.db.buzzerCycles;
  }

  public get buzzerAttempts() {
    this.db.buzzerAttempts ??= [];
    return this.db.buzzerAttempts;
  }

  public get antiCheatEvents() {
    this.db.antiCheatEvents ??= [];
    return this.db.antiCheatEvents;
  }

  public get connectivityEvents() {
    this.db.connectivityEvents ??= [];
    return this.db.connectivityEvents;
  }

  public get sessionEvents() {
    this.db.sessionEvents ??= [];
    return this.db.sessionEvents;
  }

  public get data(): StoreDatabase {
    return this.db;
  }

  public save(): void {
    this.persist(this.db);
  }

  public getUserById(id: string) {
    return this.db.users.find((u) => u.id === id) ?? null;
  }

  public getUserByEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    return (
      this.db.users.find((u) => u.email.toLowerCase() === normalized) ?? null
    );
  }

  public appendAudit(entry: {
    competitionId?: string | null;
    actorUserId: string;
    actorName: string;
    actorRole: RoleCode;
    action: string;
    entityType: string;
    entityId?: string | null;
    reason?: string | null;
    beforeState?: unknown;
    afterState?: unknown;
  }): AuditLogRecord {
    const record: AuditLogRecord = {
      id: crypto.randomUUID(),
      competitionId: entry.competitionId ?? null,
      actorUserId: entry.actorUserId,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      reason: entry.reason ?? null,
      beforeState: entry.beforeState ?? null,
      afterState: entry.afterState ?? null,
      createdAt: new Date().toISOString(),
    };
    this.db.auditLogs.unshift(record);
    this.save();
    return record;
  }

  /**
   * Creates an immutable CompetitionQuestionSnapshot from a QuestionBank item.
   * Subsequent edits or archival in QuestionBank NEVER mutate this snapshot.
   */
  public createQuestionSnapshot(
    roundId: string,
    source: QuestionBankRecord,
    orderIndex: number,
    selectionMode: 'MANUAL' | 'SET' | 'RANDOM',
    overrides?: {
      timeLimitSecOverride?: number | null;
      correctPointsOverride?: number | null;
      wrongPointsOverride?: number | null;
      unansweredPointsOverride?: number | null;
      bonusPointsOverride?: number | null;
    },
  ): CompetitionQuestionSnapshot {
    const correctOpt = source.options.find((o) => o.isCorrect);
    return {
      id: crypto.randomUUID(),
      roundId,
      sourceQuestionId: source.id,
      orderIndex,
      selectionMode,
      snapshotPrompt: source.promptText,
      snapshotMediaUrl: source.mediaUrl,
      snapshotQuestionType: source.questionType,
      snapshotOptions: source.options
        .slice()
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((o) => ({
          key: o.optionKey,
          text: o.optionText,
          mediaUrl: o.mediaUrl,
        })),
      snapshotCorrectKey: correctOpt?.optionKey ?? null,
      snapshotReferenceAnswer: source.referenceAnswerText || null,
      snapshotExplanation: source.explanation || null,
      timeLimitSecOverride: overrides?.timeLimitSecOverride ?? null,
      correctPointsOverride: overrides?.correctPointsOverride ?? null,
      wrongPointsOverride: overrides?.wrongPointsOverride ?? null,
      unansweredPointsOverride: overrides?.unansweredPointsOverride ?? null,
      bonusPointsOverride: overrides?.bonusPointsOverride ?? null,
      status: 'PENDING',
    };
  }
}

export const arenaStore = new LocalFileArenaStore();
