# 04 — Database Design: QUIZ ARENA

> **เอกสารฉบับที่ 4 จาก 6** | สถานะ: อัปเดตตาม Confirmed Decisions (Revision Round 2)  
> **DBMS เป้าหมาย:** PostgreSQL 16+ (ใช้งานร่วมกับ Prisma ORM)  
> **หลักการออกแบบ:** ACID Integrity, Immutable Question Snapshots, Append-Only Score Ledger, Zero-Duplicate Constraints และ Fast Live-State Hydration

---

## 1. ภาพรวมความสัมพันธ์ของฐานข้อมูล (Entity-Relationship Diagram)

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_to
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : defined_in

    events ||--o{ competitions : contains
    competitions ||--o{ competition_referees : assigns
    users ||--o{ competition_referees : acts_as
    competitions ||--o{ competition_rounds : has
    competitions ||--|| competition_live_states : tracks
    competitions ||--o{ competition_teams : registers

    subjects ||--o{ question_bank : categorizes
    question_bank ||--o{ question_bank_options : has
    question_sets ||--o{ question_set_items : groups
    question_bank ||--o{ question_set_items : included_in

    competition_rounds ||--o{ competition_questions : snapshots
    question_bank ||--o{ competition_questions : source_optional

    competition_teams ||--o{ team_sessions : connects_via
    competition_questions ||--o{ player_answers : receives
    competition_teams ||--o{ player_answers : submits

    competition_questions ||--o{ buzzer_cycles : opens
    buzzer_cycles ||--o{ buzzer_attempts : records
    buzzer_cycles |o--o| score_ledger : links_score_tx
    competition_teams ||--o{ buzzer_attempts : presses

    competitions ||--o{ score_ledger : logs
    competition_teams ||--o{ score_ledger : affects
    competition_rounds ||--o{ score_ledger : scoped_to

    competition_teams ||--o{ anti_cheat_events : triggers_focus
    competition_teams ||--o{ connectivity_events : logs_network
    competition_teams ||--o{ session_events : logs_session
    team_sessions ||--o{ session_events : tracks
    users ||--o{ audit_logs : performs
```

---

## 2. การออกแบบกลุ่มตารางข้อมูล (Domain-by-Domain Schema)

### 2.1 Authentication & RBAC (แยกสิทธิ์ Admin และ Referee ชัดเจน)

| ตาราง | ฟิลด์สำคัญ (Key Fields) | คำอธิบายและข้อกำหนด |
|---|---|---|
| `users` | `id (UUID PK)`, `email (UNIQUE)`, `password_hash`, `full_name`, `is_active`, `last_login_at`, `created_at`, `updated_at` | บัญชี Staff (Super Admin, Admin, Referee) |
| `roles` | `id (UUID PK)`, `code (UNIQUE: SUPER_ADMIN, ADMIN, REFEREE)`, `name`, `description` | บทบาทหลักในระบบ |
| `permissions` | `id (UUID PK)`, `code (UNIQUE)`, `module`, `description` | สิทธิ์ละเอียด เช่น `competition:manage`, `live:control`, `score:adjust`, `team:unlock`, `audit:read` |
| `user_roles` | `user_id (FK)`, `role_id (FK)` (`PK(user_id, role_id)`) | 1 บุคคลถือได้ทั้ง `ADMIN` และ `REFEREE` พร้อมกัน |
| `role_permissions` | `role_id (FK)`, `permission_id (FK)` (`PK`) | Mapping สิทธิ์ของแต่ละ Role |
| `competition_referees` | `id (UUID PK)`, `competition_id (FK)`, `user_id (FK)`, `can_adjust_score (BOOL)`, `can_unlock_team (BOOL)`, `assigned_by (FK)`, `created_at` | มอบหมายกรรมการเข้าคุมเฉพาะการแข่งขันและกำหนดสิทธิ์รายรายการ (`UNIQUE(competition_id, user_id)`) |

---

### 2.2 Events, Competitions & Flexible Round Configuration

| ตาราง | ฟิลด์สำคัญ (Key Fields) | คำอธิบายและข้อกำหนด |
|---|---|---|
| `events` | `id (UUID PK)`, `title`, `description`, `organizer`, `start_date`, `end_date`, `status (DRAFT/ACTIVE/ARCHIVED)`, `created_by (FK)`, `created_at` | งาน/กิจกรรมหลักที่รวมหลายการแข่งขัน |
| `competitions` | `id (UUID PK)`, `event_id (FK)`, `title`, `code (VARCHAR(12) UNIQUE)`, `status (DRAFT/READY/LIVE/PAUSED/FINISHED)`, `ranking_config (JSONB)`, `anti_cheat_config (JSONB)`, `host_disconnect_policy (ENUM: AUTO_PAUSE/NOTIFY_ONLY)`, `started_at`, `finished_at`, `created_by (FK)` | ตัวการแข่งขันแต่ละรายการ; `ranking_config` เก็บเกณฑ์การจัดอันดับและ Tie-breaker |
| `competition_rounds` | `id (UUID PK)`, `competition_id (FK)`, `order_index (INT)`, `title`, `format (ENUM: SIMULTANEOUS_QUIZ, BUZZER_BATTLE)`, `mobile_option_display_mode (ENUM: LETTER_ONLY, LETTER_AND_TEXT DEFAULT 'LETTER_ONLY')`, `default_time_limit_sec (INT)`, `use_per_question_timer (BOOL)`, `default_correct_points (NUMERIC(8,2))`, `default_wrong_points (NUMERIC(8,2))`, `default_unanswered_points (NUMERIC(8,2))`, `default_bonus_points (NUMERIC(8,2))`, `format_config (JSONB)`, `status (PENDING/ACTIVE/COMPLETED)` | ตั้งค่ารอบได้อย่างอิสระ (`UNIQUE(competition_id, order_index)`); `mobile_option_display_mode` กำหนดรูปแบบตัวเลือกบนมือถือสำหรับรอบ `SIMULTANEOUS_QUIZ` ในระดับรอบ (**ไม่มี Override รายข้อใน `competition_questions`**); `format_config` รองรับการขยายรูปแบบรอบใหม่ในอนาคต |

---

### 2.3 Question Bank, Question Sets & Immutable Snapshots

> **หัวใจสำคัญของความถูกต้อง:** เมื่อเลือกหรือสุ่มข้อสอบเข้าสู่รอบการแข่งขัน ระบบจะคัดลอกเนื้อหาโจทย์ ตัวเลือก รูปภาพ และเฉลยมาเก็บใน `competition_questions` เป็น **Snapshot ถาวร** หากภายหลังมีการแก้ไขหรือลบข้อสอบใน `question_bank` ประวัติการแข่งขันเดิมจะยังคงสมบูรณ์ 100%

| ตาราง | ฟิลด์สำคัญ (Key Fields) | คำอธิบายและข้อกำหนด |
|---|---|---|
| `subjects` | `id (UUID PK)`, `name (UNIQUE)`, `code`, `color_tag` | หมวดวิชา (เช่น คณิตศาสตร์, ฟิสิกส์, วิทยาการคอมพิวเตอร์) |
| `question_bank` | `id (UUID PK)`, `subject_id (FK)`, `difficulty (ENUM: EASY/MEDIUM/HARD)`, `question_type (ENUM: MULTIPLE_CHOICE/SHORT_ANSWER)`, `prompt_text (TEXT)`, `media_url`, `explanation (TEXT)`, `reference_answer_text (TEXT)`, `tags (TEXT[])`, `is_archived (BOOL)`, `created_by (FK)`, `updated_at` | คลังข้อสอบต้นฉบับ |
| `question_bank_options` | `id (UUID PK)`, `question_id (FK)`, `option_key (VARCHAR(4): A/B/C/D)`, `option_text (TEXT)`, `media_url`, `is_correct (BOOL)`, `order_index (INT)` | ตัวเลือกของข้อสอบในคลัง (`UNIQUE(question_id, option_key)`) |
| `question_sets` | `id (UUID PK)`, `title`, `description`, `subject_id (FK NULL)`, `created_by (FK)`, `created_at` | ชุดข้อสอบที่สร้างเตรียมไว้ล่วงหน้า |
| `question_set_items` | `question_set_id (FK)`, `question_id (FK)`, `order_index (INT)` (`PK(question_set_id, question_id)`) | ข้อสอบภายในชุด |
| `competition_questions` | `id (UUID PK)`, `round_id (FK)`, `source_question_id (FK NULL)`, `order_index (INT)`, `selection_mode (MANUAL/SET/RANDOM)`, **`snapshot_prompt (TEXT)`**, **`snapshot_media_url`**, **`snapshot_question_type`**, **`snapshot_options (JSONB)`**, **`snapshot_correct_key (VARCHAR(4))`**, **`snapshot_reference_answer (TEXT)`**, **`snapshot_explanation (TEXT)`**, `time_limit_sec_override (INT NULL)`, `correct_points_override (NUMERIC NULL)`, `wrong_points_override (NUMERIC NULL)`, `unanswered_points_override (NUMERIC NULL)`, `bonus_points_override (NUMERIC NULL)`, `status (PENDING/DISPLAYED/ACTIVE/REVEALED/COMPLETED)` | **Snapshot ถาวรของข้อสอบที่ใช้แข่งจริง** พร้อมรองรับการ Override เวลาและคะแนนรายข้อ (`UNIQUE(round_id, order_index)`) |

---

### 2.4 Teams, Sessions & Live State Hydration

| ตาราง | ฟิลด์สำคัญ (Key Fields) | คำอธิบายและข้อกำหนด |
|---|---|---|
| `competition_teams` | `id (UUID PK)`, `competition_id (FK)`, `team_code (VARCHAR(16))`, `team_name`, `institution`, `join_pin_hash`, `is_locked (BOOL DEFAULT FALSE)`, `locked_at`, `locked_reason`, `violation_count (INT DEFAULT 0)`, `cached_total_score (NUMERIC(10,2) DEFAULT 0)`, `status (REGISTERED/ACTIVE/DISQUALIFIED)` | รายชื่อทีมในการแข่งขัน (`UNIQUE(competition_id, team_code)`) |
| `team_sessions` | `id (UUID PK)`, `team_id (FK)`, `session_token_hash (UNIQUE)`, `device_fingerprint`, `user_agent`, `socket_id`, `is_active (BOOL)`, `connected_at`, `last_seen_at`, `disconnected_at` | จัดการ Session 1 เครื่องต่อ 1 ทีม ใช้กู้คืนการเชื่อมต่อเมื่อเน็ตหลุดและตรวจจับ Duplicate Session |
| `competition_live_states` | `competition_id (UUID PK FK)`, `current_round_id (FK NULL)`, `current_question_id (FK NULL)`, `current_buzzer_cycle_id (FK NULL)`, `active_mobile_option_display_mode (ENUM: LETTER_ONLY, LETTER_AND_TEXT NULL)`, `phase (ENUM: WAITING, ROUND_INTRO, QUESTION_DISPLAYED, TIMER_RUNNING, TIMER_FINISHED, BUZZER_OPEN, BUZZER_WINNER, BUZZER_CLOSED, ANSWER_REVEALED, LEADERBOARD, FINISHED)`, `is_paused (BOOL)`, `paused_at (TIMESTAMPTZ NULL)`, `pause_reason`, `timer_started_at (TIMESTAMPTZ)`, `timer_ends_at (TIMESTAMPTZ)`, `timer_remaining_ms (INT)`, `eliminated_team_ids (UUID[])`, `state_version (BIGINT)`, `updated_at` | **ตารางสถานะสดแบบ 1:1 ต่อการแข่งขัน** อัปเดตแบบ Write-Through ทุก Transition เพื่อกู้คืนหน้าจอได้ทันที (`active_mobile_option_display_mode` ล็อกค่าที่ใช้กับคำถามปัจจุบัน ณ ตอนเปิดข้อ เพื่อป้องกันไม่ให้การแก้ตั้งค่าหลังเริ่มแข่งกระทบข้อที่กำลังดำเนินอยู่; `is_paused` แยกอิสระจาก `phase`) |

---

### 2.5 Round 1 (Simultaneous Answers) & Round 2 (Buzzer Cycles)

| ตาราง | ฟิลด์สำคัญ (Key Fields) | คำอธิบายและข้อกำหนด |
|---|---|---|
| `player_answers` | `id (UUID PK)`, `competition_question_id (FK)`, `team_id (FK)`, `selected_option_key (VARCHAR(4) NULL)`, `status (ENUM: SUBMITTED, UNANSWERED)`, `is_correct (BOOL NULL)`, `server_received_at (TIMESTAMPTZ)`, `response_time_ms (INT NULL)`, `client_request_id (UUID)`, `points_awarded (NUMERIC(8,2) NULL)` | เก็บคำตอบ Round 1; **ไม่เปลี่ยนโครงสร้างการเก็บคำตอบ** โดยอ้างอิงเฉพาะรหัสตัวเลือก `selected_option_key` (`A/B/C/D`) ทั้งในโหมด `LETTER_ONLY` และ `LETTER_AND_TEXT` และ **บังคับ `UNIQUE(competition_question_id, team_id)`** ป้องกันส่งซ้ำและแก้ไขหลังยืนยัน 100% |
| `buzzer_cycles` | `id (UUID PK)`, `competition_question_id (FK)`, `cycle_number (INT)`, `status (ENUM: OPEN, WON, JUDGED_CORRECT, JUDGED_INCORRECT, CLOSED)`, `opened_by (FK users)`, `opened_at (TIMESTAMPTZ)`, `closed_at (TIMESTAMPTZ)`, `winner_team_id (FK competition_teams NULL)`, `won_at (TIMESTAMPTZ)`, `judgment_result (ENUM: CORRECT, INCORRECT NULL)`, `judgment_reason (TEXT NULL)`, `judgment_idempotency_key (UUID UNIQUE NULL)`, `points_awarded (NUMERIC(8,2) NULL)`, `score_ledger_id (FK score_ledger NULL)`, `judged_by (FK users NULL)`, `judged_at (TIMESTAMPTZ NULL)` | เก็บประวัติการเปิด/เปิดซ้ำ/ปิด Buzzer และการตัดสินคำตอบด้วยวาจา (`VERBAL` Only — ไม่มีฟิลด์ส่งคำตอบผ่านมือถือใน Round 2) พร้อม `judgment_idempotency_key` ป้องกันการตัดสินซ้ำ และเชื่อมโยงตรงกับ `score_ledger` (`UNIQUE(competition_question_id, cycle_number)`) |
| `buzzer_attempts` | `id (UUID PK)`, `buzzer_cycle_id (FK)`, `team_id (FK)`, `server_received_at (TIMESTAMPTZ)`, `reaction_time_ms (INT)`, `outcome (ENUM: WINNER, LATE, REJECTED_ELIMINATED, REJECTED_LOCKED, REJECTED_CLOSED)` | บันทึกทุกการกด Buzzer พร้อมเวลาที่ Server รับจริง รองรับการเปิดใหม่หลายครั้งในคำถามเดียว เพื่อตรวจสอบความโปร่งใสและดูสถิติความเร็ว |

#### การตรวจสอบความครบถ้วนของข้อมูล Buzzer Workflow (Confirmed `VERBAL` Mode Traceability Check)
| ข้อมูลที่ต้องบันทึกตามข้อกำหนด | ตารางและฟิลด์ที่รองรับ | หมายเหตุ |
|---|---|---|
| 1. กรรมการผู้ตัดสิน (Referee) | `buzzer_cycles.judged_by` (FK `users`) | ระบุบัญชีกรรมการที่กด `CORRECT` / `INCORRECT` |
| 2. เวลาตัดสิน (Timestamp) | `buzzer_cycles.judged_at` (`TIMESTAMPTZ`) | บันทึกเวลาตาม Server Clock |
| 3. ทีมที่ได้สิทธิ์ตอบ (Team) | `buzzer_cycles.winner_team_id` (FK `competition_teams`) | บันทึกทันทีเมื่อชนะ Atomic Lock |
| 4. คำถาม (Question) | `buzzer_cycles.competition_question_id` (FK `competition_questions`) | อ้างอิงข้อสอบ Snapshot ที่ใช้แข่งจริง |
| 5. รอบการเปิด Buzzer (Buzzer Cycle) | `buzzer_cycles.id` + `buzzer_cycles.cycle_number` | เพิ่มทีละ 1 ทุกครั้งที่ `OPEN` / `REOPEN` ในข้อเดิม |
| 6. ผลการตัดสิน (Judgment Result) | `buzzer_cycles.status` (`JUDGED_CORRECT`/`JUDGED_INCORRECT`) + `judgment_result` (`CORRECT`/`INCORRECT`) | ป้องกันตัดสินซ้ำด้วย `judgment_idempotency_key` และ Conditional Update |
| 7. เหตุผลการตัดสิน (ถ้ามี) | `buzzer_cycles.judgment_reason` | Optional text สำหรับบันทึกคำอธิบายของกรรมการ |
| 8. คะแนนที่ได้รับ (Score Transaction) | `buzzer_cycles.points_awarded` + `buzzer_cycles.score_ledger_id` ↔ `score_ledger.buzzer_cycle_id` | บันทึกใน DB Transaction เดียวกัน ตรวจสอบย้อนหลังได้ 100% |

---

### 2.6 Score Ledger, Event Logs (Anti-Cheat / Connectivity / Session) & Audit Logs (Append-Only)

> **การแยกหมวดหมู่ Event ระดับฐานข้อมูล:** แยก `anti_cheat_events`, `connectivity_events` และ `session_events` เป็น 3 ตารางอิสระ เพื่อรับประกันว่าการหลุดการเชื่อมต่อตามปกติจะไม่ถูกปะปนหรือนับเป็น Anti-Cheat Strike อัตโนมัติ

| ตาราง | ฟิลด์สำคัญ (Key Fields) | คำอธิบายและข้อกำหนด |
|---|---|---|
| `score_ledger` | `id (UUID PK)`, `competition_id (FK)`, `round_id (FK NULL)`, `competition_question_id (FK NULL)`, `buzzer_cycle_id (FK buzzer_cycles NULL)`, `team_id (FK)`, `entry_type (ENUM: AUTO_CORRECT, AUTO_WRONG, AUTO_UNANSWERED, BONUS, MANUAL_ADJUSTMENT)`, `delta_points (NUMERIC(8,2))`, `balance_after (NUMERIC(10,2))`, `reason (TEXT NULL — บังคับเมื่อเป็น MANUAL_ADJUSTMENT)`, `created_by (FK users NULL)`, `created_at (TIMESTAMPTZ)` | **บัญชีคะแนนแบบ Append-Only** ห้ามแก้แถวเดิม เชื่อมโยงได้ทั้ง Round 1 (`competition_question_id`) และ Round 2 (`buzzer_cycle_id`) |
| `anti_cheat_events` | `id (UUID PK)`, `competition_id (FK)`, `team_id (FK)`, `session_id (FK NULL)`, `event_type (ENUM: TAB_HIDDEN, PAGE_HIDE, WINDOW_BLUR)`, `strike_number_after (INT)`, `action_taken (ENUM: LOG_ONLY, WARNING_SENT, TEAM_LOCKED)`, `metadata (JSONB)`, `occurred_at (TIMESTAMPTZ)` | บันทึกเฉพาะสัญญาณการออกจากหน้าจอ/แท็บจาก Browser APIs ที่มีผลต่อ 2-Strike Policy |
| `connectivity_events` | `id (UUID PK)`, `competition_id (FK)`, `actor_type (ENUM: PLAYER_TEAM, HOST_DISPLAY, REFEREE)`, `team_id (FK NULL)`, `user_id (FK NULL)`, `session_id (FK NULL)`, `event_type (ENUM: SOCKET_DISCONNECTED, SOCKET_RECONNECTED, HOST_DISCONNECTED, HOST_RECONNECTED, HEARTBEAT_TIMEOUT)`, `disconnect_duration_ms (INT NULL)`, `triggered_auto_pause (BOOL DEFAULT FALSE)`, `metadata (JSONB)`, `occurred_at (TIMESTAMPTZ)` | บันทึกประวัติการเชื่อมต่อและอินเทอร์เน็ตหลุดแยกขาดจาก Anti-Cheat (**ไม่เพิ่ม `violation_count` โดยอัตโนมัติ**) |
| `session_events` | `id (UUID PK)`, `competition_id (FK)`, `team_id (FK)`, `session_id (FK NULL)`, `event_type (ENUM: SESSION_CREATED, SESSION_RESUMED, DUPLICATE_SESSION_ATTEMPT, SESSION_REVOKED, DEVICE_SWITCHED)`, `device_fingerprint`, `ip_address`, `handled_by (FK users NULL)`, `metadata (JSONB)`, `occurred_at (TIMESTAMPTZ)` | บันทึกวงจรชีวิต Session และเหตุการณ์พยายามล็อกอินซ้ำซ้อน เพื่อการตรวจสอบความปลอดภัยและการเปลี่ยนเครื่อง |
| `audit_logs` | `id (UUID PK)`, `competition_id (FK NULL)`, `actor_user_id (FK users)`, `actor_role (VARCHAR(32))`, `action (VARCHAR(64))`, `entity_type (VARCHAR(64))`, `entity_id (UUID NULL)`, `reason (TEXT NULL)`, `before_state (JSONB)`, `after_state (JSONB)`, `ip_address`, `created_at (TIMESTAMPTZ)` | บันทึกการเปลี่ยนแปลงสำคัญทั้งหมด (ปลดล็อกทีม, ปรับคะแนน, Pause/Resume, แก้ไขกติกา, จัดการสิทธิ์) |

---

## 3. Indexes & Data Integrity Constraints ที่สำคัญ

1. **ป้องกันส่งคำตอบซ้ำใน Round 1:**
   - `UNIQUE (competition_question_id, team_id)` บนตาราง `player_answers`
2. **ป้องกันผู้ชนะ Buzzer มากกว่า 1 ทีม และการกดตัดสินซ้ำใน Round 2:**
   - เก็บ `winner_team_id` เป็นคอลัมน์เดียวใน `buzzer_cycles` และอัปเดตด้วยเงื่อนไข `WHERE id = $1 AND status = 'OPEN' AND winner_team_id IS NULL` ควบคู่กับ Atomic Lock ในหน่วยความจำ
   - ป้องกันการตัดสินซ้ำและการบันทึกคะแนนซ้ำด้วยการอัปเดต `WHERE id = $1 AND status = 'WON' AND judgment_result IS NULL` ควบคู่กับ `UNIQUE (judgment_idempotency_key)` และ `UNIQUE (buzzer_cycle_id)` (Partial Unique Index บน `score_ledger WHERE buzzer_cycle_id IS NOT NULL`)
3. **ป้องกัน 1 ทีมมี Active Session ซ้อนกัน (กรณีบังคับ 1 เครื่องต่อ 1 ทีม):**
   - Partial Unique Index: `CREATE UNIQUE INDEX uq_active_team_session ON team_sessions (team_id) WHERE is_active = true;`
4. **ความเร็วในการคำนวณ Leaderboard, Buzzer Audit & รายงาน:**
   - Index `(competition_id, team_id, created_at)` บน `score_ledger`
   - Index `(competition_id, round_id, team_id)` บน `score_ledger` สำหรับคะแนนแยกตามรอบ
   - Index `(buzzer_cycle_id)` บน `score_ledger` (WHERE `buzzer_cycle_id IS NOT NULL`)
   - Index `(competition_id, occurred_at DESC)` บน `anti_cheat_events`, `connectivity_events` และ `session_events`
   - Index `(competition_id, created_at DESC)` บน `audit_logs`
5. **การตรวจสอบความถูกต้องของคะแนนปรับมือ (Check Constraint):**
   - `CHECK (entry_type <> 'MANUAL_ADJUSTMENT' OR (reason IS NOT NULL AND length(trim(reason)) > 0))` — บังคับในระดับฐานข้อมูลเลยว่าห้ามปรับคะแนน Manual โดยไม่ระบุเหตุผล

---

## 4. ตัวอย่างโครงสร้าง JSONB ที่ใช้ใน Schema

### `competition_questions.snapshot_options`
```json
[
  { "key": "A", "text": "แรงโน้มถ่วงของโลก", "mediaUrl": null },
  { "key": "B", "text": "แรงแม่เหล็กไฟฟ้า", "mediaUrl": null },
  { "key": "C", "text": "แรงนิวเคลียร์อย่างเข้ม", "mediaUrl": null },
  { "key": "D", "text": "แรงนิวเคลียร์อย่างอ่อน", "mediaUrl": null }
]
```

### `competitions.ranking_config`
```json
{
  "allowNegativeTotalScore": true,
  "tieBreakers": ["TOTAL_SCORE_DESC", "CORRECT_COUNT_DESC", "AVG_RESPONSE_TIME_ASC"],
  "showLiveLeaderboardToPlayers": false
}
```
*(หมายเหตุ: ค่าจริงของ `ranking_config` และ `anti_cheat_config` จะตั้งค่าตามคำตอบที่เจ้าของโครงการยืนยันในเอกสาร [06-open-questions.md](file:///Users/home/Documents/antigravity/quiz-arena/docs/06-open-questions.md))*
