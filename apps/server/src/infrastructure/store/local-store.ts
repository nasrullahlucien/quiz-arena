import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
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

  const q1 = crypto.randomUUID();
  const q2 = crypto.randomUUID();
  const q3 = crypto.randomUUID();
  const q4 = crypto.randomUUID();
  const q5 = crypto.randomUUID();
  const q6 = crypto.randomUUID();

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
    questions: [
      {
        id: q1,
        subjectId: subjPhys,
        difficulty: 'EASY',
        questionType: 'MULTIPLE_CHOICE',
        promptText:
          'วัตถุมวล $m = 2\\text{ kg}$ เคลื่อนที่ด้วยความเร็ว $v = 5\\text{ m/s}$ พลังงานจลน์ $E_k = \\frac{1}{2}mv^2$ มีค่าเท่าใด?',
        mediaUrl: null,
        explanation: 'แทนค่า $E_k = \\frac{1}{2}(2)(5)^2 = 25\\text{ J}$',
        referenceAnswerText: '',
        tags: ['mechanics', 'energy'],
        isArchived: false,
        options: [
          { id: crypto.randomUUID(), optionKey: 'A', optionText: '$10\\text{ J}$', mediaUrl: null, isCorrect: false, orderIndex: 0 },
          { id: crypto.randomUUID(), optionKey: 'B', optionText: '$25\\text{ J}$', mediaUrl: null, isCorrect: true, orderIndex: 1 },
          { id: crypto.randomUUID(), optionKey: 'C', optionText: '$50\\text{ J}$', mediaUrl: null, isCorrect: false, orderIndex: 2 },
          { id: crypto.randomUUID(), optionKey: 'D', optionText: '$100\\text{ J}$', mediaUrl: null, isCorrect: false, orderIndex: 3 },
        ],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: q2,
        subjectId: subjMath,
        difficulty: 'MEDIUM',
        questionType: 'MULTIPLE_CHOICE',
        promptText:
          'ค่าของลิมิต $$\\lim_{x \\to 0} \\frac{\\sin(3x)}{x}$$ เท่ากับข้อใด?',
        mediaUrl: null,
        explanation: 'ใช้เอกลักษณ์ $\\lim_{u \\to 0} \\frac{\\sin u}{u} = 1$ จะได้คำตอบเท่ากับ $3$',
        referenceAnswerText: '',
        tags: ['calculus', 'limits'],
        isArchived: false,
        options: [
          { id: crypto.randomUUID(), optionKey: 'A', optionText: '$0$', mediaUrl: null, isCorrect: false, orderIndex: 0 },
          { id: crypto.randomUUID(), optionKey: 'B', optionText: '$1$', mediaUrl: null, isCorrect: false, orderIndex: 1 },
          { id: crypto.randomUUID(), optionKey: 'C', optionText: '$3$', mediaUrl: null, isCorrect: true, orderIndex: 2 },
          { id: crypto.randomUUID(), optionKey: 'D', optionText: '$\\infty$', mediaUrl: null, isCorrect: false, orderIndex: 3 },
        ],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: q3,
        subjectId: subjChem,
        difficulty: 'EASY',
        questionType: 'MULTIPLE_CHOICE',
        promptText:
          'สารละลายกรดแก่ $\\text{HCl}$ เข้มข้น $10^{-3}\\text{ M}$ ที่อุณหภูมิ $25^\\circ\\text{C}$ มีค่า $\\text{pH}$ เท่าใด?',
        mediaUrl: null,
        explanation: '$\\text{pH} = -\\log[\\text{H}^+] = -\\log(10^{-3}) = 3$',
        referenceAnswerText: '',
        tags: ['acid-base', 'pH'],
        isArchived: false,
        options: [
          { id: crypto.randomUUID(), optionKey: 'A', optionText: '$2$', mediaUrl: null, isCorrect: false, orderIndex: 0 },
          { id: crypto.randomUUID(), optionKey: 'B', optionText: '$3$', mediaUrl: null, isCorrect: true, orderIndex: 1 },
          { id: crypto.randomUUID(), optionKey: 'C', optionText: '$11$', mediaUrl: null, isCorrect: false, orderIndex: 2 },
          { id: crypto.randomUUID(), optionKey: 'D', optionText: '$14$', mediaUrl: null, isCorrect: false, orderIndex: 3 },
        ],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: q4,
        subjectId: subjCS,
        difficulty: 'MEDIUM',
        questionType: 'MULTIPLE_CHOICE',
        promptText:
          'ความซับซ้อนเชิงเวลา (Time Complexity) ในกรณีแย่ที่สุดของ Binary Search บนอาร์เรย์เรียงลำดับขนาด $n$ คือข้อใด?',
        mediaUrl: null,
        explanation: 'Binary Search แบ่งช่วงค้นหาลงครึ่งหนึ่งในแต่ละรอบ จึงใช้ $O(\\log n)$',
        referenceAnswerText: '',
        tags: ['algorithms', 'complexity'],
        isArchived: false,
        options: [
          { id: crypto.randomUUID(), optionKey: 'A', optionText: '$O(1)$', mediaUrl: null, isCorrect: false, orderIndex: 0 },
          { id: crypto.randomUUID(), optionKey: 'B', optionText: '$O(\\log n)$', mediaUrl: null, isCorrect: true, orderIndex: 1 },
          { id: crypto.randomUUID(), optionKey: 'C', optionText: '$O(n)$', mediaUrl: null, isCorrect: false, orderIndex: 2 },
          { id: crypto.randomUUID(), optionKey: 'D', optionText: '$O(n \\log n)$', mediaUrl: null, isCorrect: false, orderIndex: 3 },
        ],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: q5,
        subjectId: subjMath,
        difficulty: 'HARD',
        questionType: 'SHORT_ANSWER',
        promptText:
          'จงหาค่าของอินทิกรัลจำกัดเขต $$\\int_{0}^{2} (3x^2 + 2x)\\,dx$$',
        mediaUrl: null,
        explanation: '$[x^3 + x^2]_0^2 = (8 + 4) - 0 = 12$',
        referenceAnswerText: '$12$',
        tags: ['calculus', 'buzzer'],
        isArchived: false,
        options: [],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: q6,
        subjectId: subjPhys,
        difficulty: 'HARD',
        questionType: 'SHORT_ANSWER',
        promptText:
          'ตัวต้านทาน $6\\,\\Omega$ และ $3\\,\\Omega$ ต่อขนานกัน ความต้านทานรวม $R_{\\text{eq}}$ มีค่ากี่โอห์ม?',
        mediaUrl: null,
        explanation: '$\\frac{1}{R_{\\text{eq}}} = \\frac{1}{6} + \\frac{1}{3} = \\frac{1}{2} \\Rightarrow R_{\\text{eq}} = 2\\,\\Omega$',
        referenceAnswerText: '$2\\,\\Omega$',
        tags: ['electricity', 'buzzer'],
        isArchived: false,
        options: [],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
    ],
    questionSets: [
      {
        id: crypto.randomUUID(),
        title: 'STEM Core Pack A (LaTeX Ready)',
        description: 'ชุดข้อสอบมาตรฐานสำหรับรอบ Simultaneous Quiz (4 ข้อตัวอย่าง)',
        subjectId: null,
        questionIds: [q1, q2, q3, q4],
        createdBy: adminId,
        createdAt: now,
        updatedAt: now,
      },
    ],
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
        reason: 'Initial roles, subjects, and starter question bank seeded',
        beforeState: null,
        afterState: null,
        createdAt: now,
      },
    ],
    settings: {
      organizationName: 'QUIZ ARENA Academic Committee',
      defaultHostDisconnectPolicy: 'AUTO_PAUSE',
      defaultAntiCheatStrikeLimit: 2,
      defaultLocale: 'th',
      updatedAt: now,
    },
  };
}

class LocalFileArenaStore {
  private db: StoreDatabase;

  constructor() {
    this.db = this.load();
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
    this.persist(seeded);
    return seeded;
  }

  private persist(data: StoreDatabase = this.db): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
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
