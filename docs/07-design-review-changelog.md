# 07 — Design Review Changelog: QUIZ ARENA

> **เอกสารฉบับที่ 7** | สถานะ: อัปเดตล่าสุด **Revision Round 3 (Pre-Build Gate Decisions Confirmed)**  
> **ขอบเขต:** บันทึกประวัติการปรับปรุงเอกสารออกแบบระบบทั้งหมด ระบุเอกสารที่แก้ไข หัวข้อที่เปลี่ยนแปลง เหตุผล และผลกระทบต่อเอกสารอื่น *(ไม่มีการเขียน Source Code, ไม่มีการสร้าง Database Migration และไม่มีการติดตั้ง Dependencies)*

---

## Revision Round 3 — Pre-Build Gate Decisions Confirmed (Group A)

เจ้าของโครงการยืนยันคำตอบกลุ่ม A ครบทั้ง 4 ประเด็นพร้อมเข้าสู่การพัฒนา:

| รหัส | หัวข้อที่ยืนยัน | ข้อสรุป | เอกสารที่อัปเดต |
|---|---|---|---|
| **Q5.4** | ภาษาของ UI (Localization) | **สลับได้ 2 ภาษา (TH / EN)** ครบทุก Surface (`next-intl` + `LanguageSwitcher`) | `01`, `02`, `03`, `05`, `06` |
| **Q2.3** | สมการคณิตศาสตร์/วิทยาศาสตร์ | **รองรับ LaTeX (KaTeX) ตั้งแต่เฟสแรก** (`MathContentRenderer` + Live Preview ใน Question Editor, Host, Referee, Player) | `01`, `02`, `03`, `05`, `06` |
| **Q5.3** | โหมดการ Deploy | **รองรับทั้ง 2 แบบ** — Cloud Deployment และ Local Arena / LAN (Docker Compose) | `01`, `02`, `05`, `06` |
| **Q5.5** | สิทธิ์ปรับตัวเลือกมือถือ Round 1 | **เฉพาะ `Admin` / `Super Admin` เท่านั้น** (สอดคล้องกับ RBAC Matrix — API ปฏิเสธ `403` หากเป็น Role `REFEREE` อย่างเดียว) | `01`, `02`, `03`, `05`, `06` |

---

## Revision Round 2 — Confirmed Decisions & UX/UI Blueprint Update

### 1. สรุปข้อกำหนดที่ได้รับการยืนยัน (Confirmed Requirements Locked In)
1. **Buzzer Answer Mode = `VERBAL` Only (ปิด Q2.1):** Round 2 ใช้การตอบด้วยวาจาเท่านั้น ไม่มีช่องกรอก/ส่งคำตอบบนมือถือ กรรมการตัดสิน `CORRECT` / `INCORRECT` พร้อมป้องกันการตัดสินซ้ำ
2. **Round 1 Mobile Options = `CONFIGURABLE` (ปิด Q1.2):** ตั้งค่าระดับรอบ 1 ได้ 2 รูปแบบคือ `LETTER_ONLY` และ `LETTER_AND_TEXT` พร้อม Mobile Preview ก่อนบันทึก โดยไม่เปลี่ยนโครงสร้างการเก็บคำตอบ, ไม่เพิ่มการตั้งค่ารายข้อโดยอัตโนมัติ และป้องกันไม่ให้การแก้ไขหลังเริ่มแข่งกระทบคำถามปัจจุบัน
3. **Referee Control Layout = `RESPONSIVE`:** ใช้ Workspace เดียวกันปรับตาม Viewport (Desktop 3 คอลัมน์ / Tablet 2 คอลัมน์หรือ Collapsible Side Panel โดยคำสั่งหลักเข้าถึงได้โดยไม่ต้องเลื่อนหา / Mobile Single-column เรียงตามลำดับงานโดยไม่ย่อ Desktop และไม่เปลี่ยนสิทธิ์หรือ Logic)

### 2. ตารางรายละเอียดการเปลี่ยนแปลง (เอกสาร, หัวข้อ, เหตุผล และผลกระทบข้ามเอกสาร)

| # | หัวข้อที่เปลี่ยนแปลง | เอกสารที่แก้ไข | รายละเอียดการแก้ไข | เหตุผลในการแก้ไข | ผลกระทบต่อเอกสารอื่น |
|---|---|---|---|---|---|
| **C2-1** | **Round 2 Buzzer = `VERBAL` Only & ตัด Mobile Submission ออกทั้งหมด** | `01`, `02`, `03`, `04`, `05`, `06` | • ตัดคำสั่ง `player:submit_buzzer_answer` และทางเลือก Option B/C (ส่งคำตอบผ่านมือถือใน Round 2) ออกทั้งหมด<br/>• ตัดฟิลด์ `answer_mode`, `submitted_answer_key`, `submitted_answer_text`, `submitted_at` ออกจาก `buzzer_cycles`<br/>• กำหนดสถานะ Player Remote ชัดเจน: `BUZZER OPEN`, `BUZZER CLOSED`, `YOU WON`, `NOT SELECTED`, `INCORRECT / ELIMINATED`<br/>• กำหนด Host Display แสดงทีมที่ได้สิทธิ์ตอบ + สถานะ `WAITING FOR ANSWER` + ผลการตัดสิน `CORRECT`/`INCORRECT` (ไม่แสดงรายละเอียดการตัดสิทธิ์ทั้งหมด) | ยึดตามข้อสรุปของเจ้าของโครงการที่ยืนยันให้ Round 2 ตอบด้วยวาจาเท่านั้น ลดความซับซ้อนของ UX บนมือถือผู้เล่นและ Schema ฐานข้อมูลที่ไม่จำเป็น | ปรับ Sequence Diagram, Screen Inventory (H5, R4, R5, P4, P7–P9), Socket Event Contract, DB Schema, Phase 4 AC และปิด Q2.1 ใน `06-open-questions.md` |
| **C2-2** | **Referee `CORRECT` / `INCORRECT` & ป้องกันการตัดสินซ้ำ** | `01`, `02`, `03`, `04`, `05` | • ปรับมาตรฐาน Enum จาก `JUDGED_WRONG`/`WRONG` เป็น **`JUDGED_INCORRECT`** และ **`INCORRECT`** ให้ตรงกันทุกเอกสาร<br/>• เพิ่ม Client Command `referee:judge_buzzer` พร้อม `idempotencyKey`<br/>• เพิ่ม `buzzer_cycles.judgment_idempotency_key (UUID UNIQUE NULL)`, Conditional Update `WHERE status = 'WON' AND judgment_result IS NULL` และ Partial Unique Index บน `score_ledger(buzzer_cycle_id)`<br/>• ยืนยันบันทึกครบ: Referee (`judged_by`), Timestamp (`judged_at`), Team (`winner_team_id`), Question (`competition_question_id`), Buzzer Cycle (`id`/`cycle_number`), Result (`CORRECT`/`INCORRECT`), Reason และ Score Transaction | ป้องกัน Double-click หรือกรรมการกดพร้อมกันจนบันทึกคะแนนซ้ำซ้อนในสนามแข่งจริง และให้ชื่อ Enum ตรงกับปุ่ม UI บน Referee Control | กระทบ Event Contract (`02`), UI Guard บน R5 (`03`), DB Constraints (`04`), และ Phase 4 Acceptance Criteria (`05`) |
| **C2-3** | **Round 1 Mobile Options = `CONFIGURABLE` (`LETTER_ONLY` / `LETTER_AND_TEXT`) + Mobile Preview** | `01`, `02`, `03`, `04`, `05`, `06` | • เพิ่มฟิลด์ `competition_rounds.mobile_option_display_mode (LETTER_ONLY \| LETTER_AND_TEXT)` ระดับรอบ (**ไม่เพิ่ม Per-Question Override โดยอัตโนมัติ**)<br/>• เพิ่ม `competition_live_states.active_mobile_option_display_mode` ล็อกค่าที่ใช้ ณ ตอนเปิดข้อ (`question:displayed`) เพื่อป้องกันไม่ให้การแก้ไขหลังเริ่มแข่งกระทบคำถามที่กำลังดำเนินอยู่<br/>• เพิ่ม **Interactive Mobile Preview** ใน Competition Setup Wizard (A6) และ Round Configuration (A8)<br/>• ยืนยันโครงสร้าง `player_answers.selected_option_key` คงเดิมไม่เปลี่ยนแปลง และห้ามแก้ไขหลัง Confirm | ตอบโจทย์การใช้งานจริงทั้งห้องเล็ก (ดูจอโปรเจกเตอร์แบบ `LETTER_ONLY`) และห้องใหญ่ที่นั่งไกล (`LETTER_AND_TEXT`) โดยยังคงความปลอดภัยและไม่ทำให้คำถามที่กำลังเล่นอยู่กระตุกหรือเปลี่ยนรูปแบบกลางคัน | กระทบ Wizard Step 2/3/5 & P5 (`03`), Payload `question:displayed` (`02`), ตาราง `competition_rounds` & `competition_live_states` (`04`), Phase 2–3 AC (`05`), ปิด Q1.2 และเพิ่ม **Q5.5** ด้านสิทธิ์ RBAC ของ Referee ใน `06-open-questions.md` |
| **C2-4** | **Referee Control `RESPONSIVE` Workspace (Desktop / Tablet / Mobile)** | `01`, `02`, `03`, `05`, `06` | • ยกระดับโหมด Mobile (`<768px`) จากโหมดดูสถานะฉุกเฉินใน Rev 1 เป็น **Single-Column Workflow-Ordered Layout** ที่มี Sticky Primary Action Dock สำหรับปุ่มสำคัญ (`START TIMER`, `OPEN BUZZER`, `CORRECT`, `INCORRECT`, `REOPEN BUZZER`) โดยไม่ย่อ Desktop Layout ลงโดยตรง<br/>• กำหนดโหมด Tablet (`768–1279px`) ให้คำสั่งหลักเข้าถึงได้ทันทีโดยไม่ต้องเลื่อนหา รองรับทั้ง Portrait และ Landscape<br/>• ระบุชัดว่า **การเปลี่ยน Layout ต้องไม่เปลี่ยน Permission หรือ Logic ของการแข่งขัน** และต้องทดสอบครบทั้ง 3 ขนาดหน้าจอ (Zero overlap/overflow, Touch Target `>=48px`) | ให้กรรมการใช้งานได้อย่างต่อเนื่องและมีสิทธิ์ครบถ้วนบนทุกอุปกรณ์ที่ใช้หน้างานจริงโดยไม่ติดข้อจำกัดเทียม | กระทบ System Pillars (`01`), Architecture Diagram & State Guard (`02`), Sitemap/Screen Inventory/Section 5.2 (`03`), และ Phase 1 Acceptance Criteria (`05`) |
| **C2-5** | **ปรับมาตรฐานชื่อไฟล์ Changelog เป็น `07-design-review-changelog.md`** | `README.md`, `07-design-review-changelog.md` | • ปรับชื่อไฟล์จาก `07_DESIGN_REVIEW_CHANGELOG.md` เป็น `07-design-review-changelog.md` ให้สอดคล้องกับรูปแบบ kebab-case ของเอกสาร `01`–`06` โดยคงประวัติ Revision Round 1 ไว้ครบถ้วน | รักษาความเป็นระเบียบของโครงสร้างเอกสารและตรงตามชื่อไฟล์ที่กำหนดในรอบอัปเดตล่าสุด | อัปเดตลิงก์ใน `docs/README.md` |

### 3. ประเด็นที่ตรวจพบความต่างเชิงสิทธิ์และบันทึกเป็น Open Question ใหม่ (ไม่เดาแทนเจ้าของโครงการ)
- **Q5.5 (สิทธิ์ของ Referee ในการตั้งค่ารูปแบบตัวเลือกมือถือ Round 1):** ข้อสรุป 1.2 ระบุ *"Admin/Referee สามารถกำหนดรูปแบบก่อนเริ่มการแข่งขัน"* ขณะที่ RBAC Matrix เดิมแยกสิทธิ์ตั้งค่ารอบไว้ที่ `Admin` เท่านั้น จึงบันทึกเป็น Open Question `Q5.5` ใน [06-open-questions.md](file:///Users/home/Documents/antigravity/quiz-arena/docs/06-open-questions.md) เพื่อให้เจ้าของโครงการยืนยันขอบเขตสิทธิ์ของ Referee ที่ไม่ได้ถือบทบาท Admin ร่วมด้วย

---

## Revision Round 1 — Initial UX/UI & System Design Review (Archived History)

สรุปการปรับปรุงที่ดำเนินการเสร็จสิ้นไปแล้วในรอบทบทวนที่ 1 เพื่อความต่อเนื่องของประวัติเอกสาร:

| รหัส | ประเด็นที่ตรวจพบและแก้ไข | เอกสารที่ได้รับผลกระทบ |
|---|---|---|
| **REV-01** | กำหนด Breakpoints และพฤติกรรมการยุบ/ขยาย Panel สำหรับ Referee Control Workspace *(และต่อยอดเป็น Single-column เต็มรูปแบบบน Mobile ใน Rev 2)* | `01`, `03`, `05` |
| **REV-02** | ปรับ Host Display (โดยเฉพาะ H5 Buzzer Battle) เป็น **Audience-First** ตัดข้อมูลภายใน (`eliminatedTeamIds`, Anti-Cheat, Lock Status) ออกจาก Host และห้อง `comp:{id}:host` | `02`, `03`, `05` |
| **REV-03** | วางห่วงโซ่ Buzzer Workflow 6 ขั้นตอนและผูก `buzzer_cycles` ↔ `score_ledger` (`buzzer_cycle_id` / `score_ledger_id`) *(และตัด Mobile Submission ออกตาม Confirmed `VERBAL` ใน Rev 2)* | `01`, `02`, `03`, `04`, `05` |
| **REV-04** | แยก Event Taxonomy และฐานข้อมูลเป็น 3 ตารางอิสระ: `anti_cheat_events`, `connectivity_events` (**ไม่นับ Strike อัตโนมัติ**), และ `session_events` พร้อมสื่อสารข้อจำกัด Browser อย่างโปร่งใส และเพิ่ม Q4.3 | `01`, `02`, `03`, `04`, `05`, `06` |
| **REV-05** | ขยาย UX ของ Admin Dashboard (Live/Upcoming/Status Summary/Quick Actions/Recent Activities) และ Question Bank (Search/Filter/Bulk Selection/Slide-over 16:9 Preview/Question Sets/Quick Add to Round) | `03`, `05` |
| **REV-06** | ยกระดับ Competition Setup Wizard (A6) เป็น 5 ขั้นตอนครบวงจร พร้อม Summary Card และ Validation Checklist | `03`, `05` |
| **REV-07** | เพิ่มรายละเอียด Leaderboard Design (Top 3 Showcase, Full Ranking Table, คะแนนรวม/แยกรอบ, Rank Delta, Auto-Pagination บนโปรเจกเตอร์ และ Minimal Motion Guardrail) | `03`, `05` |
| **REV-08** | Cross-Document Consistency Audit: ปรับชื่อ Canonical Phases (`competition_live_states.phase`), Client Commands vs. 17 Server Events, Field Names (`paused_at`, `buzzer_attempts.outcome`, `snapshot_correct_key`, `actor_role`, `audit_logs.created_at`), Route Params (`:competitionId`) และ Color Token (`--border-subtle #24344D`) ให้ตรงกันทุกฉบับ | `01`–`06`, `README.md` |

---

## ประเด็นที่ยังรอเจ้าของโครงการยืนยัน (Remaining Group B Open Questions — 11 ข้อ)

ดูรายละเอียดใน [06-open-questions.md](file:///Users/home/Documents/antigravity/quiz-arena/docs/06-open-questions.md) *(ทั้งหมดสามารถใช้ค่า Default แบบตั้งค่าได้ไปก่อนระหว่างสร้าง M0–M2 และปรับภายหลังได้โดยไม่รื้อโครงสร้าง)*:
- **Round 1:** `Q1.1`, `Q1.3`
- **Round 2:** `Q2.2`
- **Scoring & Ranking:** `Q3.1`, `Q3.2`, `Q3.3`
- **Anti-Cheat / Connectivity / Session:** `Q4.1`, `Q4.2`, `Q4.3`
- **Operations:** `Q5.1`, `Q5.2`
