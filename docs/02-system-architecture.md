# 02 — System Architecture: QUIZ ARENA

> **เอกสารฉบับที่ 2 จาก 6** | สถานะ: อัปเดตตาม Pre-Build Gate Decisions (Revision Round 3)  
> **ขอบเขต:** การวิเคราะห์และเลือก Technology Stack, โครงสร้าง 6 Layer, สถาปัตยกรรม Real-time & Concurrency Control, การซิงค์เวลา Server, ความปลอดภัย และการกู้คืนระบบ

---

## 1. การวิเคราะห์และเสนอ Technology Stack

ก่อนเลือกใช้เครื่องมือ ได้ประเมินความเหมาะสมจากข้อกำหนดหลักของ QUIZ ARENA ได้แก่ **Real-time State Synchronization ความหน่วงต่ำ**, **Atomic Concurrency สำหรับ Buzzer**, **ความง่ายในการดูแลรักษาด้วย TypeScript แบบ End-to-End**, และ **ความเสถียรในการ Deploy ทั้งแบบ Cloud และ Local LAN ในสถานที่จัดแข่ง**

### 1.1 Stack ที่แนะนำ (Recommended Stack)

| Layer | เทคโนโลยีที่แนะนำ | เหตุผลในการเลือก | ข้อควรระวัง / ทางเลือกอื่น |
|---|---|---|---|
| **Frontend Framework** | **Next.js (App Router) + React + TypeScript** | รองรับ Routing แยกชัดเจนระหว่าง Admin, Referee, Host และ Player; ใช้ Type ร่วมกับ Backend ได้; Ecosystem แข็งแกร่ง | หลีกเลี่ยงการรัน Socket.IO Server ไว้ใน Serverless Edge Functions (ต้องใช้ Custom Node Server หรือแยก Backend Service) |
| **Styling & UI System** | **Tailwind CSS + Radix UI Primitives + KaTeX + next-intl (TH/EN)** | ปรับแต่ง Design Tokens ของธีม **DARK COMPETITION — BALANCED UI** ได้ 100%, แสดงสมการ LaTeX ความเร็วสูงด้วย KaTeX (Zero layout shift บนโปรเจกเตอร์/มือถือ), และสลับภาษา UI ได้ 2 ภาษา (**TH / EN**) ตั้งแต่เฟสแรก | ต้องสร้าง Design Token & Custom Component Wrapper เอง และ Sanitize HTML/LaTeX Input เสมอ |
| **Backend & Real-time Server** | **Node.js (Fastify หรือ NestJS) + Socket.IO (แยกเป็น Dedicated Realtime/API Service ใน Monorepo)** | การแยก Node.js Stateful Server ออกจาก Next.js ทำให้รองรับ Persistent WebSocket Connections, Room Management, Server Timers และ Horizontal Scaling ได้เสถียรกว่ามาก และสามารถรันบนเครื่อง Local Server ในห้องแข่งได้ง่าย | ใช้ **Monorepo (Turborepo / pnpm workspace)** เพื่อแชร์ `packages/shared` (Zod Schemas, Event Types, Domain Constants) ระหว่าง Web และ Server |
| **Database (Primary)** | **PostgreSQL + Prisma ORM** | รองรับ ACID Transactions, Partial Unique Indexes, JSONB สำหรับ Question Snapshot, และ Row-level Locking (`SELECT ... FOR UPDATE`) ที่จำเป็นต่อความถูกต้องของคะแนนและ Buzzer | — |
| **In-Memory Lock & Cache (Optional / Production)** | **Redis** (พร้อม In-Memory Adapter สำหรับโหมด Single-Instance / Local LAN) | ใช้ทำ Atomic Buzzer Lock (`SET key value NX PX`), Socket.IO Redis Adapter สำหรับ Scale หลาย Node, และเก็บ Live Timer State | ในระยะเริ่มต้นหรือการแข่งบนเครื่อง Local เครื่องเดียว สามารถใช้ In-Memory Lock + PostgreSQL Transaction ได้ทันที และสลับเป็น Redis ผ่าน Interface ได้โดยไม่แก้ Business Logic |
| **Validation** | **Zod** | ใช้ Schema เดียวกันทั้งฝั่ง Client Form Validation และ Server API/WebSocket Payload Validation | — |
| **Auth** | **Session-based JWT (HTTP-only Cookie) สำหรับ Staff (Super Admin / Admin / Referee)** + **Signed Team Session Token สำหรับ Player** | แยกวงจร Authentication ระหว่างผู้ดูแลระบบ (Email/Password + RBAC) กับทีมผู้เข้าแข่งขัน (Join Code / QR + Device Binding) ชัดเจน ไม่ปะปนกัน | รองรับการ Revoke Session ทันทีเมื่อพบ Duplicate Session |

> **เหตุผลที่แนะนำ Monorepo (`apps/web` + `apps/server` + `packages/shared`):**
> การพยายามยัด Socket.IO ลงใน Next.js App Router ทำให้เกิดปัญหาเรื่อง Hot Reload, Production Build และ Serverless Deployment การแยก `apps/server` (Node.js + Socket.IO + REST API) ใน Monorepo เดียวกันช่วยให้โค้ดสะอาด ทดสอบ Business Logic & Race Condition แยกได้ง่าย และ Deploy ด้วย Docker Compose เพียงชุดเดียวได้ทั้งบน Cloud หรือบน Notebook/Server ในห้องแข่งขัน

---

## 2. สถาปัตยกรรมระบบ 6 ชั้น (6-Layer Architecture)

```mermaid
flowchart TB
    subgraph Clients["1. Presentation Layer (Next.js App Router + Design System)"]
        direction LR
        AdminUI["Admin Dashboard<br/>(Desktop)"]
        RefUI["Referee Control Center<br/>(Responsive: Desktop / Tablet / Mobile)"]
        HostUI["Host Projector Display<br/>(16:9 Read-Only)"]
        PlayerUI["Player Remote<br/>(Mobile First)"]
    end

    subgraph Security["5. Authentication & Authorization Layer"]
        StaffAuth["Staff Auth Guard<br/>(RBAC: SuperAdmin / Admin / Referee)"]
        TeamAuth["Player Session Guard<br/>(Team Token + Device Binding + Lock Check)"]
    end

    subgraph Transport["3. Real-time & API Transport Layer"]
        REST["REST API<br/>(CRUD: Events, Questions, Teams, Reports)"]
        WS["Socket.IO Gateway<br/>(Namespaces/Rooms: admin, referee, host, player)"]
    end

    subgraph App["2. Application & Domain Layer (Server-Authoritative)"]
        CompEngine["Competition State Machine<br/>(Idle / Live / Paused / Finished)"]
        TimerEngine["Server Timer Engine<br/>(Monotonic Clock + Pause Offset)"]
        BuzzerEngine["Atomic Buzzer Arbiter<br/>(Single-Winner Lock + Cycle History)"]
        ScoreEngine["Scoring & Ranking Engine<br/>(Rule Evaluation + Ledger)"]
        AntiCheat["Event & Session Monitor<br/>(Anti-Cheat / Connectivity / Session)"]
    end

    subgraph Audit["6. Audit & Observability Layer"]
        AuditSvc["Audit Log Service<br/>(Score Edits, Unlocks, State Changes)"]
        Metrics["Structured Logger & Health Check"]
    end

    subgraph Data["4. Data Persistence Layer"]
        PG[("PostgreSQL<br/>(ACID, Snapshots, Score Ledger)")]
        LockStore[("Atomic Lock Store<br/>(In-Memory / Redis)")]
    end

    AdminUI & RefUI --> StaffAuth
    HostUI --> StaffAuth
    PlayerUI --> TeamAuth

    StaffAuth & TeamAuth --> REST & WS

    REST --> CompEngine & ScoreEngine
    WS --> CompEngine & TimerEngine & BuzzerEngine & AntiCheat

    CompEngine & TimerEngine & BuzzerEngine & ScoreEngine & AntiCheat --> AuditSvc
    CompEngine & ScoreEngine & AuditSvc --> PG
    BuzzerEngine & TimerEngine --> LockStore
    BuzzerEngine --> PG
```

### หน้าที่ของแต่ละ Layer
1. **Presentation Layer (`apps/web`):** แสดงผล UI ตาม Design System, จัดการ Local UI State เท่านั้น **ห้ามมี Business Logic การคิดคะแนน การตัดสิน Buzzer หรือการตัดสินเวลาหมด**
2. **Application Layer (`apps/server/src/domain`):** ศูนย์รวม Business Logic ทั้งหมด แบ่งเป็น Engine ย่อยที่ทดสอบด้วย Unit Test ได้โดยไม่ต้องพึ่ง UI
3. **Real-time Layer (`apps/server/src/realtime`):** จัดการ Socket.IO Rooms แยกตาม Role (`comp:{id}:host`, `comp:{id}:referee`, `comp:{id}:players`, `comp:{id}:team:{teamId}`) เพื่อควบคุมว่าใครมีสิทธิ์รับ Payload แบบใด (เช่น ไม่ส่งเฉลยเข้าห้อง `players` หรือ `host` ก่อนเวลา)
4. **Data Layer (`apps/server/src/infrastructure/db`):** PostgreSQL ผ่าน Prisma ORM พร้อม Repository Pattern และ Transaction Helper
5. **Authentication & Authorization Layer:** แยก Middleware สำหรับ REST และ Socket Handshake ตรวจสอบทั้งตัวตน บทบาท สิทธิ์ในการคุมการแข่งขันรายการนั้นๆ และสถานะการถูกล็อกของทีม
6. **Audit & Logging Layer:** บันทึกเหตุการณ์สำคัญทั้งหมดลงตาราง `audit_logs`, `anti_cheat_events`, `connectivity_events` และ `session_events` แบบ Append-Only ห้ามแก้ไขหรือลบ โดยแยกหมวดหมู่ Anti-Cheat ออกจาก Connectivity และ Session ชัดเจน

---

## 3. สถาปัตยกรรม Real-time และ Event Contract

### 3.1 การแบ่ง Socket Rooms เพื่อความปลอดภัยของข้อมูล (Zero Answer Leakage)

การแบ่ง Room ตาม Role เป็นมาตรการป้องกันสำคัญไม่ให้ผู้เล่นเปิด DevTools ดักจับ WebSocket Packet เพื่อดูเฉลยก่อนเวลา:

| Room Pattern | สมาชิก | ข้อมูลที่ได้รับ |
|---|---|---|
| `comp:{id}:referee` | Referee ที่ได้รับมอบหมาย + Admin ที่เปิดดู | Full State รวม **เฉลย (Answer Key)**, รายชื่อทีมที่ส่งคำตอบแล้ว, `eliminatedTeamIds` ของข้อปัจจุบัน, Anti-Cheat / Connectivity / Session Alerts, Team Lock & Online Status |
| `comp:{id}:host` | Host Projector Display | **Audience-Only State:** โจทย์, ตัวเลือก, เวลา, จำนวนทีมที่ส่งแล้ว, สถานะ Buzzer (`BUZZER_OPEN`/`WAITING FOR ANSWER`/`BUZZER_CLOSED`), ทีมผู้ชนะ Buzzer, ผลการตัดสิน (`CORRECT`/`INCORRECT`), คะแนนที่เกี่ยวข้อง, เฉลย (เฉพาะเมื่อ `answer:revealed`), Leaderboard (**ไม่ส่ง `eliminatedTeamIds` รายทีม, Anti-Cheat Alerts, Lock Status หรือข้อมูลภายใน**) |
| `comp:{id}:players` | ทีมผู้เข้าแข่งขันทั้งหมดในห้อง | Player-Safe State: หมายเลขข้อ, ตัวเลือกตามโหมดที่ตั้งค่าของรอบ 1 (`LETTER_ONLY` ส่งเฉพาะ `optionKey` / `LETTER_AND_TEXT` ส่ง `optionKey` + `text` ที่สอดคล้องกับ `snapshot_options`), เวลา, สถานะ Buzzer (`BUZZER OPEN` / `BUZZER CLOSED` / ทีมผู้ชนะ — **ไม่มีช่องส่งคำตอบใน Round 2 และไม่มีเฉลยจนกว่าจะ Reveal**) |
| `comp:{id}:team:{teamId}` | เฉพาะเครื่องของทีมนั้น | Private Team Events: `team:locked`, `team:unlocked`, `anti_cheat:warning`, สถานะสิทธิ์ Buzzer ของทีมตน (`YOU WON` / `NOT SELECTED` / `ELIMINATED`), ผลการยืนยันคำตอบของทีมตนเอง |

### 3.2 Canonical Command & Event Contract

เพื่อป้องกันความสับสนระหว่างคำสั่งขาเข้าจาก Client กับ Event ขาออกที่ Server กระจายไปยังห้องต่างๆ จึงแยก **Client Commands** ออกจาก **17 Core Server Broadcast Events** ชัดเจน:

#### A. Client-to-Server Commands (Action Requests)
| Command Name | Sender | Payload หลัก | การทำงานของ Server |
|---|---|---|---|
| `player:submit_answer` | Player (Round 1) | `{ questionId, optionKey, clientRequestId }` | ตรวจ Timer + Lock + Duplicate → บันทึก `player_answers` อ้างอิง `optionKey` → ส่ง `answer:submitted` |
| `player:buzz` | Player (Round 2) | `{ questionId, cycleId }` | ตรวจ Eligibility + Lock → Atomic Lock → บันทึก `buzzer_cycles` & `buzzer_attempts` → ส่ง `buzzer:winner` *(Round 2 ตอบด้วยวาจาเท่านั้น ไม่มีคำสั่งส่งคำตอบจากมือถือ)* |
| `player:report_focus_event` | Player | `{ eventType: TAB_HIDDEN \| PAGE_HIDE \| WINDOW_BLUR, metadata }` | บันทึก `anti_cheat_events` → นับ Strike (1 = `anti_cheat:warning`, 2 = `team:locked`) |
| `referee:judge_buzzer` | Referee (Round 2) | `{ cycleId, judgmentResult: CORRECT \| INCORRECT, reason?, idempotencyKey }` | ตรวจสิทธิ์ + Atomic Guard (`status = 'WON' AND judgment_result IS NULL`) ป้องกันตัดสินซ้ำ → บันทึก `buzzer_cycles` + `score_ledger` → ส่ง `buzzer:judged` + `score:updated` |

#### B. 17 Core Server Broadcast Events
| Event Name | Direction | Target Rooms | Payload หลัก (สรุป — Role-Filtered) | ผลต่อ Database |
|---|---|---|---|---|
| `competition:started` | Server → Client | all rooms | `competitionId, startedAt, currentRoundId` | Update `competitions.status = LIVE`, `competition_live_states` |
| `competition:paused` | Server → Client | all rooms | `competitionId, reason, pausedAt, timerRemainingMs` | Persist `is_paused = true, paused_at, timer_remaining_ms` + `audit_logs` |
| `competition:resumed` | Server → Client | all rooms | `competitionId, resumedAt, timerEndsAt` | Clear `is_paused, paused_at`, set new `timer_ends_at` + `audit_logs` |
| `question:displayed` | Server → Client | role-filtered | `questionId, orderIndex, questionNumber, prompt, options, mobileOptionDisplayMode` *(Player รับ `options` ตามโหมด `LETTER_ONLY` หรือ `LETTER_AND_TEXT` ที่ล็อกไว้ ณ ขณะแสดงข้อนี้ เพื่อไม่ให้การแก้ตั้งค่าระหว่างแข่งกระทบข้อที่กำลังดำเนินอยู่; Referee รับเฉลยเพิ่ม)* | Update `competition_live_states.current_question_id`, `active_mobile_option_display_mode`, `phase = QUESTION_DISPLAYED` |
| `timer:started` | Server → Client | all rooms | `questionId, durationMs, serverNow, timerEndsAt` | Persist `timer_started_at`, `timer_ends_at`, `phase = TIMER_RUNNING` |
| `timer:finished` | Server → Client | all rooms | `questionId, finishedAt, submittedCount, totalActiveTeams` | Insert `UNANSWERED` in `player_answers` + `phase = TIMER_FINISHED` |
| `answer:submitted` | Server → Client | `team:{id}` + `referee` + `host` | Team: `{ questionId, selectedOptionKey, status }`<br/>Ref/Host: `{ submittedCount, totalActiveTeams }` *(Ref รับ `teamId` เพิ่ม, Host ไม่เห็นคำตอบที่เลือก)* | ยืนยันหลังบันทึก `player_answers` |
| `answer:revealed` | Server → Client | all rooms | `questionId, correctOptionKey, explanation, optionStats` *(Referee รับ `teamResults` ครบทุกทีม)* | Update `phase = ANSWER_REVEALED` + Write `score_ledger` |
| `buzzer:opened` | Server → Client | role-filtered | All: `{ questionId, cycleId, cycleNumber, openedAt }`<br/>Ref: +`eligibleTeamIds`; Team: +`isEligible` | Insert `buzzer_cycles (OPEN)` + `phase = BUZZER_OPEN` |
| `buzzer:closed` | Server → Client | all rooms | `questionId, cycleId, closedReason, closedAt` | Update `buzzer_cycles (CLOSED)` + `phase = BUZZER_CLOSED` |
| `buzzer:winner` | Server → Client | all rooms | `questionId, cycleId, winnerTeamId, winnerTeamName, hostStatus: 'WAITING_FOR_ANSWER', wonAtServerMs` | Atomic Lock + Update `buzzer_cycles (WON)` + `phase = BUZZER_WINNER` |
| `buzzer:reopened` | Server → Client | role-filtered | Host: `{ questionId, newCycleId, cycleNumber, reopenedAt }` *(ไม่ส่งรายชื่อทีมหมดสิทธิ์)*<br/>Ref: +`eliminatedTeamIds`; Team: +`isEligible` | Insert new `buzzer_cycles (OPEN)` + `phase = BUZZER_OPEN` |
| `score:updated` | Server → Client | ref/host/team | `teamId, deltaPoints, newTotalScore, entryType, cycleId?` | Insert `score_ledger` + Update `competition_teams.cached_total_score` |
| `leaderboard:updated` | Server → Client | host/ref/players* | `overallRankings[], roundRankings[], rankDeltas[]` | Derived from `score_ledger` |
| `team:locked` | Server → Client | `referee` + `team:{id}` | `teamId, reason, strikeCount, lockedAt` *(ไม่ส่งเข้า Host)* | Update `competition_teams.is_locked = true` + `anti_cheat_events` / `audit_logs` |
| `team:unlocked` | Server → Client | `referee` + `team:{id}` | `teamId, unlockedBy, reason, unlockedAt` *(ไม่ส่งเข้า Host)* | Update `competition_teams.is_locked = false` + `audit_logs` |
| `team:reconnected` | Server → Client | `referee` + `team:{id}` | `teamId, reconnectedAt, fullStateSnapshot` | Update `team_sessions.last_seen_at` + Insert `connectivity_events (SOCKET_RECONNECTED)` |

#### C. Supplementary Support Events (Internal Sync & Monitoring)
- `state:sync` — Full Role-Filtered Snapshot เมื่อ Client เชื่อมต่อหรือ Reload
- `buzzer:judged` — แจ้งผลการตัดสินของกรรมการ (`CORRECT` / `INCORRECT`, `deltaPoints`, `judgedAt`) ไปยัง Host (แสดงผลและคะแนน), Referee (รายละเอียดครบ), และทีมผู้ชนะ
- `anti_cheat:warning` — แจ้งเตือน Strike 1 เฉพาะ `team:{id}` และ `referee` (ไม่ส่งเข้า Host)
- `connectivity:status_changed` — แจ้งสถานะ Online/Offline ของทีมและ Host เฉพาะห้อง `referee` (**ไม่สร้าง Strike**)

---

## 4. กลไกทางเทคนิคที่สำคัญ (Critical Technical Mechanisms)

### 4.1 การแก้ปัญหา Buzzer Race Condition (Atomic Single-Winner Guarantee)
เมื่อมี 50 ทีมกดปุ่ม BUZZ ในเวลาห่างกันไม่กี่มิลลิวินาที ระบบใช้กลไก **2-Tier Atomic Arbitration**:
1. **Validation Gate:** ตรวจสอบสิทธิ์ทีม (Active, Not Locked, ไม่อยู่ใน `eliminated_team_ids` ของข้อนี้) และสถานะ `cycle.status === OPEN`
2. **Atomic Lock (Fast Path):** ใช้ Atomic Lock ต่อ `buzzer_cycle_id` (Redis `SET lock:buzzer:{cycleId} {teamId} NX PX 30000` หรือ Node Single-threaded Map Guard ในโหมด Single-Instance) — จะมีเพียง **1 Request เท่านั้น** ที่ผ่าน Lock นี้ได้
3. **Database Durability (Write-Through):** ผู้ที่ชนะ Lock จะถูกบันทึกลง PostgreSQL (`buzzer_cycles.winner_team_id` + `buzzer_attempts`) ทันทีก่อน Broadcast Event `buzzer:winner` ออกไปยังทุกหน้าจอ ส่วนทีมที่กดเข้ามาทีหลังจะถูกบันทึกเป็น `buzzer_attempts (outcome = LATE)` เพื่อเก็บสถิติความเร็ว (Reaction Audit) โดยไม่กระทบผู้ชนะ

### 4.2 Server-Authoritative Timer & Clock Skew Compensation
- ห้ามเชื่อเวลาเครื่อง Client เพราะนาฬิกามือถือแต่ละเครื่องอาจคลาดเคลื่อนได้หลายวินาที
- เมื่อเชื่อมต่อ WebSocket สำเร็จ Server ส่ง `server_time_ms` กลับไปให้ Client คำนวณค่า `clockOffset = server_time_ms - Date.now()` (แบบ NTP-lite)
- เมื่อเริ่มจับเวลา Server ส่ง `timerEndsAt` (Epoch ms ของ Server) และตั้ง **Server-Side Timer** เป็นตัวปิดรับคำตอบจริง
- Client แสดงตัวเลขถอยหลังโดยคำนวณจาก `remaining = timerEndsAt - (Date.now() + clockOffset)`
- หากคำตอบมาถึง Server หลัง `Date.now() > timerEndsAt` (อาจกำหนด Grace Buffer เชิงเครือข่ายหรือไม่กำหนดก็ได้ — ดู Open Questions) Server จะปฏิเสธคำตอบทันที

### 4.3 การป้องกันการส่งคำตอบซ้ำ การตัดสินซ้ำ และการแก้ไขค่ากลางข้อ
- **Round 1 Answer Idempotency + DB Unique Constraint:** ตาราง `player_answers` มี Unique Constraint `(competition_question_id, team_id)` และบันทึกอ้างอิงเฉพาะรหัสตัวเลือก (`selected_option_key`) ไม่ว่าจะแสดงผลแบบ `LETTER_ONLY` หรือ `LETTER_AND_TEXT` ดังนั้นแม้ผู้เล่นกดย้ำปุ่ม Confirm หรือ Network Retry ส่ง Request ซ้ำ Server จะรับเฉพาะรายการแรกและปฏิเสธการแก้ไขหลังยืนยัน
- **Round 2 Double-Judgment Prevention:** คำสั่ง `referee:judge_buzzer` ใช้ Database Transaction พร้อม Conditional Update `WHERE id = $cycleId AND status = 'WON' AND judgment_result IS NULL` ควบคู่กับ `idempotencyKey` ทำให้แม้กรรมการกดปุ่ม `CORRECT` หรือ `INCORRECT` ย้ำสองครั้ง หรือมีกรรมการสองคนกดพร้อมกัน จะมีการบันทึกผลและสร้างรายการใน `score_ledger` **เพียงครั้งเดียวเท่านั้น**
- **Active-Question Config Isolation (Round 1 Mobile Options — Admin Only):** การแก้ไข `mobile_option_display_mode` (`LETTER_ONLY` / `LETTER_AND_TEXT`) อนุญาต **เฉพาะ Role `ADMIN` / `SUPER_ADMIN` เท่านั้น** (Confirmed Q5.5) และเมื่อกรรมการเปิดโจทย์ (`question:displayed`) Server จะคัดลอกค่าของรอบลงใน `competition_live_states.active_mobile_option_display_mode` หากมีการแก้ไขการตั้งค่าดังกล่าวหลังการแข่งขันเริ่มแล้ว ค่าใหม่จะมีผลเฉพาะกับข้อถัดไปเท่านั้น ไม่กระทบคำถามที่กำลังดำเนินอยู่
- **Server-Side State Guard:** ทุก Command จาก Referee และ Player ต้องตรวจ State Machine Guard ก่อนทำงาน (เช่น ห้ามส่งคำตอบในสถานะ `QUESTION_DISPLAYED` หรือ `PAUSED`, ห้ามเปิด Buzzer ในรอบที่เป็น `SIMULTANEOUS_QUIZ`) และ **การเปลี่ยน Responsive Layout ของ Referee บนอุปกรณ์ต่างขนาดจะไม่เปลี่ยน Permission หรือ Business Logic ของ Server**

### 4.4 การแยกกลไก Event (Anti-Cheat vs. Connectivity vs. Session) และการกู้คืนสถานะ
- **State Hydration:** ทุก Client เมื่อเชื่อมต่อใหม่ (`connect` / `reconnect`) จะได้รับ Event `state:sync` (Full Snapshot ตามสิทธิ์ของ Role นั้นๆ)
- **Connectivity Recovery (ไม่นับ Strike):** เมื่อ Player หลุดการเชื่อมต่อ Server บันทึก `connectivity_events (SOCKET_DISCONNECTED)` และแจ้งสถานะ Offline ไปยัง Referee เท่านั้น **ไม่เพิ่ม `violation_count`** เมื่อต่อติดด้วย `team_session_token` เดิม จะ Resume Session, อัปเดต `socket_id`, บันทึก `connectivity_events (SOCKET_RECONNECTED)` + `session_events (SESSION_RESUMED)` และส่ง `team:reconnected` โดยไม่สร้างทีมซ้ำ
- **Duplicate Session Isolation:** หากมีอุปกรณ์อื่นพยายามใช้ทีมเดียวกันขณะที่ Session เดิมยัง Active จะบันทึกใน `session_events (DUPLICATE_SESSION_ATTEMPT)` และดำเนินการตามนโยบายที่เจ้าของโครงการยืนยัน (Q4.2) แยกขาดจากการหลุดเน็ตตามปกติ
- **Host Disconnect Auto-Pause:** Server จับ Heartbeat ของห้อง `comp:{id}:host` หากจำนวน Active Host Display ลดลงเหลือ 0 ระหว่างที่สถานะการแข่งขันเป็น `TIMER_RUNNING` หรือ `BUZZER_OPEN` และนโยบาย Auto-Pause เปิดอยู่ Server จะบันทึก `connectivity_events (HOST_DISCONNECTED)`, เรียก `pauseCompetition(reason = 'HOST_DISCONNECTED')`, บันทึก `paused_at` + `timer_remaining_ms` ลง `competition_live_states`, และแจ้งเตือน Referee ทันที

---

## 5. แนวทางการ Deploy และการใช้งานจริงในสถานที่จัดแข่ง (Confirmed Q5.3: รองรับทั้ง Cloud และ Local LAN)

การแข่งขันทางวิชาการจริงมักเกิดในหอประชุมหรือโรงเรียนที่มีข้อจำกัดด้านอินเทอร์เน็ต สถาปัตยกรรมนี้จึงออกแบบให้รองรับได้ 2 รูปแบบด้วย Codebase เดียวกัน:
1. **Cloud Deployment:** รัน `apps/web` + `apps/server` + Managed PostgreSQL (และ Redis) เหมาะกับงานที่มีอินเทอร์เน็ตเสถียรหรือแข่งออนไลน์/ไฮบริด
2. **On-Premise / Local Arena Mode (Docker Compose):** รันระบบทั้งหมดบนเครื่อง Local Server/Laptop ในหอประชุมที่เชื่อมต่อกับ Local Wi-Fi Router วงเดียวกับผู้เข้าแข่งขันและโปรเจกเตอร์ ลด Latency ลงเหลือ `< 20ms` และไม่พึ่งพาอินเทอร์เน็ตภายนอก
