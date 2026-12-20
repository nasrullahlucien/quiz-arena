# 05 — Development Roadmap: QUIZ ARENA

> **เอกสารฉบับที่ 5 จาก 6** | สถานะ: อัปเดตตาม Pre-Build Gate Decisions (Revision Round 3)  
> **หลักการพัฒนา:** ออกแบบ UX/UI และ Design System ให้เสร็จก่อนพัฒนา Backend/Logic, ส่งมอบเป็น Phase ที่ทดสอบและใช้งานจริงได้ทีละส่วน, ไม่มีปุ่มหรือหน้าจอหลอก (No Dead UI)

---

## 1. ภาพรวมแผนการพัฒนาแบบแบ่งเฟส (Phased Delivery Plan)

```mermaid
flowchart LR
    P0["Phase 0<br/>Sign-off & Foundation"] --> P1["Phase 1<br/>Design System & Interactive UI"]
    P1 --> P2["Phase 2<br/>Auth, RBAC & Admin Core"]
    P2 --> P3["Phase 3<br/>Live Engine: Round 1<br/>(Simultaneous)"]
    P3 --> P4["Phase 4<br/>Live Engine: Round 2<br/>(Buzzer Battle)"]
    P4 --> P5["Phase 5<br/>Anti-Cheat, Recovery & Reports"]
    P5 --> P6["Phase 6<br/>Stage QA, Load Test & Launch"]
```

---

## 2. รายละเอียดแต่ละ Phase, Dependencies และ Acceptance Criteria

### Phase 0: Requirements Sign-off & Monorepo Foundation
- **Dependencies:** เจ้าของโครงการอนุมัติเอกสารชุด `01–07` และยืนยันคำตอบใน [06-open-questions.md](file:///Users/home/Documents/antigravity/quiz-arena/docs/06-open-questions.md)
- **ขอบเขตงาน:**
  - สร้างโครงสร้าง Monorepo (`apps/web`, `apps/server`, `packages/shared`, `packages/ui`)
  - ตั้งค่า PostgreSQL + Prisma Schema + Seed Data (Roles, Permissions, Super Admin เริ่มต้น)
  - ตั้งค่า Docker Compose สำหรับ Dev และ Local Arena Mode
  - ตั้งค่า ESLint, TypeScript Strict Mode, Shared Zod Schemas และ Test Runner
- **Acceptance Criteria:**
  - [ ] รัน `db:migrate` และ `db:seed` ผ่านสะอาด 100%
  - [ ] `apps/web` และ `apps/server` สตาร์ทและสื่อสาร Health Check + Socket Handshake ได้
  - [ ] Type definitions และ Event contracts ถูกแชร์จาก `packages/shared` เป็นจุดเดียว

---

### Phase 1: Design System & Core UI Components (UX/UI First)
- **Dependencies:** Phase 0
- **ขอบเขตงาน:**
  - สร้าง Design Tokens ของ **DARK COMPETITION — BALANCED UI** (`#0B1120`, `#111C30`, `#1B2940`, `#3985E8`, `#20C997`, `#F5B942`, `#EF5350`, `#94A3B8`, `#8B7CF6`)
  - ติดตั้ง Font ภาษาไทย (`IBM Plex Sans Thai` / `Sarabun`) + `Inter` พร้อม `tabular-nums`, ระบบสลับภาษา **TH / EN (i18n)**, และ **`MathContentRenderer` (KaTeX)** สำหรับสมการ LaTeX ตั้งแต่เฟสแรก
  - พัฒนา Tier 1 Core Primitives และ Tier 2 Competition Domain Components พร้อมรองรับ Loading / Empty / Error / Success States
  - สร้าง Layout Shells แยกชัดเจน 4 แบบ (Admin Desktop Shell, Referee Responsive Control Shell [Desktop 3-col / Tablet 2-col & Collapsible / Mobile Single-col เรียงตามลำดับงานโดยไม่เปลี่ยนสิทธิ์หรือ Logic], Host 16:9 Audience-Only Projector Shell, Player Mobile Shell)
- **Acceptance Criteria:**
  - [ ] ตรวจสอบ Contrast บนพื้นหลัง `#0B1120` ผ่านเกณฑ์ WCAG AA/AAA
  - [ ] ทดสอบแสดงผลครบทุกอุปกรณ์และทั้ง **Portrait / Landscape**: Host Shell บนจอ 1920×1080 (Audience-First), Referee Responsive Shell ครบ Desktop (`>=1280px`), Tablet (`768–1279px` ปุ่ม `START TIMER`/`OPEN BUZZER`/`CORRECT`/`INCORRECT`/`REOPEN BUZZER` เข้าถึงได้โดยไม่ต้องเลื่อนหา), Mobile (`<768px` Single-column ไม่ย่อ Desktop, ปุ่มไม่ซ้อนทับ/ข้อความไม่ล้น, Touch Target `>=48px`, สิทธิ์และ Logic เหมือน Desktop), และ Player Shell บนมือถือ 360px–430px
  - [ ] สลับภาษา **TH / EN** ได้ทันทีทุก Surface และแสดงผลสมการ **LaTeX (KaTeX)** คู่กับข้อความภาษาไทยยาวได้คมชัดไม่ขาดไม่ล้น Card และ Leaderboard ทำงานด้วย Minimal Motion ตามมาตรฐาน

---

### Phase 2: Authentication, RBAC & Admin Management Platform
- **Dependencies:** Phase 1
- **ขอบเขตงาน:**
  - ระบบ Auth สำหรับ Staff (Super Admin / Admin / Referee) พร้อม RBAC Guard แยกสิทธิ์ Admin และ Referee
  - หน้าจอ Admin กลุ่มเตรียมการแข่งขัน (A1–A15, A19):
    - Admin Dashboard (A2) ครบ 5 โซน: Live/Upcoming Competitions, Status Summary, Quick Actions, Recent Activities
    - Events & Event Detail
    - Question Bank (Search, Multi-Filter, Bulk Selection, Slide-over 16:9 Preview, Quick Add to Round), Question Editor (Live 16:9 Host Preview), Question Set Management
    - Create Competition Wizard 5 ขั้นตอน (รองรับ Rounds, การตั้งค่ารูปแบบตัวเลือกมือถือ Round 1 `LETTER_ONLY` / `LETTER_AND_TEXT` พร้อม **Mobile Preview** ระดับรอบ, Manual/Set/Random Questions, Scoring/Timing + Per-Question Overrides, Summary & Validation Checklist) และ Competition Detail
    - Round Configuration (เพิ่ม/ลบ/เรียงรอบ, ตั้งค่า `mobile_option_display_mode` พร้อม Mobile Preview, เลือกข้อสอบเอง/Set/สุ่มตามหมวด+ความยาก → สร้าง Immutable Snapshot)
    - Score & Time Configuration (ระดับรอบและ Override รายข้อ)
    - Team Management (Join Code / QR Code Generator) & Referee Assignment & User Management
- **Acceptance Criteria:**
  - [ ] ผู้ใช้ที่ถือเฉพาะ Role `REFEREE` ไม่สามารถเข้าถึงเมนู Admin CRUD ได้ (ทั้ง UI และ API คืน `403 Forbidden`)
  - [ ] แก้ไขหรือลบข้อสอบใน Question Bank หลังสร้าง Competition Snapshot แล้ว ข้อสอบใน Competition ยังคงเดิม 100%
  - [ ] ตั้งค่า `LETTER_ONLY` / `LETTER_AND_TEXT` ได้ **เฉพาะ Admin** (Referee คืน `403 Forbidden`) พร้อมตรวจสอบผ่าน Mobile Preview (รวมสมการ LaTeX) ได้ก่อนบันทึก และหากแก้ไขหลังการแข่งขันเริ่มแล้วจะไม่กระทบคำถามที่กำลังดำเนินอยู่ (และไม่มีการเพิ่ม Per-Question Mobile Option Override โดยอัตโนมัติ)
  - [ ] ทุกฟอร์มมี Validation ทั้งฝั่ง Client และ Server ครบถ้วน และไม่มีปุ่มที่กดแล้วไม่ทำงาน

---

### Phase 3: Real-time Core & Round 1 — Simultaneous Quiz
- **Dependencies:** Phase 2
- **ขอบเขตงาน:**
  - Socket.IO Gateway พร้อม Role-Scoped Rooms (`referee`, `host`, `players`, `team:{id}`)
  - Player Join Flow (P1–P4: Code/QR → Team Verify → Waiting Room → Ready)
  - Competition State Machine + Server-Authoritative Timer พร้อม Clock Skew Compensation
  - Round 1 End-to-End Flow:
    - Referee Console (R1, R2, R3, R5, R8)
    - Host Display (H1, H2, H3, H4, H6, H7, H8)
    - Player Remote (P5 Simultaneous Answer + Confirm, P6 Answer Submitted, P12 Finished)
  - Auto-Scoring Engine + Append-Only `score_ledger` + Real-time Leaderboard
- **Acceptance Criteria:**
  - [ ] การเปิดโจทย์และการเริ่มจับเวลาแยกเป็น 2 ขั้นตอนชัดเจน — ผู้เล่นไม่สามารถส่งคำตอบก่อน `timer:started`
  - [ ] คำตอบที่ส่งหลัง Server หมดเวลาถูกปฏิเสธทุกกรณี และบันทึก `UNANSWERED` สำหรับทีมที่ไม่ตอบ
  - [ ] ป้องกันการส่งซ้ำและแก้ไขคำตอบหลังกด Confirm ได้ 100% (Verified by API + DB Unique Constraint) และทั้งโหมด `LETTER_ONLY` กับ `LETTER_AND_TEXT` แสดงตัวเลือกตรงกับ `snapshot_options` โดยบันทึกคำตอบอ้างอิงเฉพาะ `selected_option_key` เหมือนกัน
  - [ ] ตรวจสอบ WebSocket Traffic ของ Player และ Host ก่อน `answer:revealed` ต้อง **ไม่พบเฉลย (`snapshot_correct_key`)** หลุดออกไปใน Payload

---

### Phase 4: Round 2 — Buzzer Battle & Manual Referee Controls
- **Dependencies:** Phase 3
- **ขอบเขตงาน:**
  - Atomic Buzzer Arbiter Engine (Single-Winner Guarantee + `buzzer_cycles` + `buzzer_attempts` history + เชื่อมโยง `score_ledger.buzzer_cycle_id`)
  - Round 2 Flow ครบวงจร (**Confirmed Mode: `VERBAL` Only — ไม่มีช่องส่งคำตอบผ่านมือถือใน Round 2**):
    - Referee Buzzer Control & `CORRECT` / `INCORRECT` Judging พร้อม Idempotency Guard ป้องกันกดตัดสินซ้ำ และแสดงทีมที่หมดสิทธิ์เฉพาะในจอกรรมการ (R4, R5)
    - Host Buzzer Battle Screen แบบ Audience-First (H5 — แสดงทีมที่ได้สิทธิ์ตอบ + `WAITING FOR ANSWER` + ผลการตัดสิน `CORRECT`/`INCORRECT` โดยไม่แสดงรายละเอียดการตัดสิทธิ์ทั้งหมด)
    - Player Buzzer Status Screens (`BUZZER OPEN`, `BUZZER CLOSED`, `YOU WON`, `NOT SELECTED`, `INCORRECT / ELIMINATED` — P7, P8, P9)
  - Reopen Buzzer Cycle พร้อมตัดสิทธิ์เฉพาะทีมที่ตอบผิดในข้อเดิม และคืนสิทธิ์เมื่อขึ้นข้อใหม่
  - Manual Score Adjustment (R6) พร้อมบังคับกรอกเหตุผลและบันทึกลง `score_ledger` + `audit_logs`
- **Acceptance Criteria:**
  - [ ] Automated Concurrency Test: ยิง `player:buzz` พร้อมกัน 50 ทีมภายใน 10ms ต้องมีผู้ชนะ **เพียง 1 ทีมเท่านั้น** ทุกครั้ง (100/100 runs)
  - [ ] ป้องกันการกดตัดสินซ้ำ (`CORRECT`/`INCORRECT`) ทั้งฝั่ง UI และ Server (`idempotencyKey` + Conditional Update + Unique `score_ledger.buzzer_cycle_id`) และบันทึกครบ: Referee, Timestamp, Team, Question, Buzzer Cycle, Judgment Result และ Score Transaction
  - [ ] ทีมที่ถูกตัดสิน `INCORRECT` ในข้อเดิมถูกบล็อกไม่ให้กด Buzzer ซ้ำเมื่อ Reopen (ทั้งฝั่ง UI และ Server) และไม่มีช่องกรอก/ส่งคำตอบบน Player Remote ใน Round 2
  - [ ] การปรับคะแนน Manual โดยไม่กรอกเหตุผลถูกปฏิเสธทั้งฝั่ง Client, API และ DB Constraint

---

### Phase 5: Anti-Cheat, Disconnection Recovery, Reports & Audit Logs
- **Dependencies:** Phase 4
- **ขอบเขตงาน:**
  - แยก Event Tracking 3 หมวดชัดเจน:
    - **Anti-Cheat Listener (`anti_cheat_events`):** `TAB_HIDDEN`, `PAGE_HIDE`, `WINDOW_BLUR` + 2-Strike Escalation (Strike 1 Warning → Strike 2 Lock Team)
    - **Connectivity Tracker (`connectivity_events`):** Socket/Host Disconnect & Reconnect (**ไม่นับ Strike อัตโนมัติ**)
    - **Session Monitor (`session_events`):** Session Lifecycle & `DUPLICATE_SESSION_ATTEMPT`
  - Team Lock Management (R7) & Player Team Locked Screen (P10) พร้อม Modal ปลดล็อกที่บังคับระบุเหตุผล + Audit Log
  - Disconnection Recovery:
    - Player `Reconnecting` Screen (P11) + Session Hydration ไม่สร้างทีมซ้ำ
    - Host Disconnect Auto-Pause + Referee Resume พร้อมคืนเวลาที่เหลือ (`timer_remaining_ms`) แม่นยำ
    - Server Crash / Browser Reload Recovery จาก `competition_live_states`
  - Admin Reports & Governance: Results (A16), Score Reports + Export CSV/Print (A17), Audit Logs Viewer (A18)
- **Acceptance Criteria:**
  - [ ] จำลอง Player สลับแท็บครั้งที่ 1 ได้ Warning, ครั้งที่ 2 ถูก Lock ทันที, กดส่งคำตอบ/Buzzer ไม่ได้จนกว่า Referee จะปลดล็อกพร้อมเหตุผล
  - [ ] จำลองปิดเน็ต Player 15 วินาทีแล้วเปิดใหม่ กลับเข้าข้อสอบเดิมและ Session เดิมได้โดยไม่เกิดทีมซ้ำ และ **ไม่ถูกนับเป็น Anti-Cheat Strike**
  - [ ] จำลองปิดแท็บ Host ระหว่างนับเวลาถอยหลัง การแข่งขันเข้า `PAUSED` อัตโนมัติ และเมื่อเปิด Host ใหม่ + Resume เวลานับต่อจากจุดเดิม
  - [ ] จำลอง Restart Server กลางการแข่งขัน สามารถโหลดสถานะ ข้อปัจจุบัน และคะแนนทั้งหมดกลับมาได้อย่างครบถ้วน

---

### Phase 6: Stage Dress Rehearsal, Load Testing & Production Hardening
- **Dependencies:** Phase 5
- **ขอบเขตงาน:**
  - End-to-End Automated Tests (Playwright) จำลองการแข่งครบ 2 รอบ พร้อมหลาย Role พร้อมกัน
  - Load Test จำลอง 100+ ทีมเชื่อมต่อและกด Buzzer / ส่งคำตอบพร้อมกัน
  - Security Audit (Auth, RBAC, Payload Leakage, Rate Limiting, Input Sanitization)
  - คู่มือการใช้งานหน้างานสำหรับ Admin, Referee และ Staff ควบคุมโปรเจกเตอร์ (Stage Runbook)
- **Acceptance Criteria:**
  - [ ] ผ่านการซ้อมแข่งเสมือนจริง (Dress Rehearsal) ครบทั้ง 2 รอบ ไม่มี Critical/High Bug
  - [ ] Latency p95 ของการกระจาย Event อยู่ที่ `< 150ms` ภายใต้โหลด 100 ทีม
  - [ ] Deploy สำเร็จได้ทั้งโหมด Cloud และ Local Arena (Docker Compose)
