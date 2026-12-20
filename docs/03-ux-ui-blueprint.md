# 03 — UX/UI Blueprint & Design System: QUIZ ARENA

> **เอกสารฉบับที่ 3 จาก 6** | สถานะ: อัปเดตตาม Pre-Build Gate Decisions (Revision Round 3)  
> **ขอบเขต:** Information Architecture, User Flows, Sitemap, Screen Inventory (ครบทั้ง 47 หน้าจอ), Wireframe Descriptions พร้อมเหตุผลการออกแบบ, Design System (**DARK COMPETITION — BALANCED UI**), และ Component Library Plan

---

## 1. ปรัชญาการออกแบบ UX/UI (Design Principles & Rationale)

การออกแบบ **QUIZ ARENA** ยึดหลัก **“Stage-First Operational Clarity”** — ระบบนี้ไม่ได้ถูกใช้งานในออฟฟิศเงียบๆ แต่ถูกใช้งานบนเวทีจริงภายใต้ความกดดันของเวลา ผู้ชมในหอประชุม กรรมการที่ต้องตัดสินใจภายในไม่กี่วินาที และนักเรียน/นักศึกษาที่จับมือถือด้วยความตื่นเต้น

### เหตุผลการออกแบบหลัก 5 ประการ
1. **Context Isolation (แยกหน้าจอตามสภาพแวดล้อมจริง):** ไม่นำ Desktop UI มาย่อเป็นมือถือ และไม่นำ Control Panel ไปวางบนจอโปรเจกเตอร์ เพราะแต่ละพื้นที่มีระยะสายตา (Viewing Distance) และภาระการตัดสินใจ (Cognitive Load) ต่างกันโดยสิ้นเชิง
2. **Error Prevention over Error Recovery (ป้องกันการกดพลาดหน้างาน):** การกระทำที่มีผลต่อกติกา (เช่น `CONFIRM ANSWER`, `START TIMER`, `REVEAL ANSWER`, `UNLOCK TEAM`, `ADJUST SCORE`) ต้องมีลำดับขั้นที่ชัดเจน (Progressive Disclosure) และปุ่มควบคุมของกรรมการต้องมี Hierarchy ชัดเจนระหว่าง Primary Action (ปุ่มเดินเกมถัดไป) กับ Destructive/Override Action (ปรับคะแนน/ปลดล็อก/จบข้อ)
3. **Calm Precision in Dark Mode (DARK COMPETITION — BALANCED UI):** พื้นหลัง Dark Navy (`#0B1120`) ช่วยลดแสงจ้าจากโปรเจกเตอร์ในห้องประชุมที่ปิดไฟ และทำให้ข้อความสีขาวกับสีสถานะ (Blue/Green/Amber/Red) โดดเด่นโดยไม่ปวดตา หลีกเลี่ยง Neon หรือ Gradient รกตาที่ลดทอนความน่าเชื่อถือของงานวิชาการ
4. **Thai Typography First-Class Support:** ข้อความภาษาไทยมีสระบน-ล่างและวรรณยุกต์ และมักมีความยาวมากกว่าภาษาอังกฤษ จึงต้องตั้ง `line-height` เผื่อไว้ (`1.5–1.65`) ใช้ `IBM Plex Sans Thai` (หรือ `Sarabun`) คู่กับ `Inter` สำหรับตัวเลข/รหัสข้อ/เวลา พร้อม `font-variant-numeric: tabular-nums` เพื่อไม่ให้ตัวเลขจับเวลาและคะแนนสั่นไหวเมื่อเปลี่ยนค่า
5. **Explicit System States Everywhere:** ทุกหน้าจอออกแบบครบ 4 สถานะเสมอ ได้แก่ **Loading State** (Skeleton / Reconnecting), **Empty State** (คำแนะนำ Action ถัดไป), **Error State** (ข้อความชัดเจน + ทางแก้), และ **Success / Active State**

---

## 2. Information Architecture (IA) & Sitemap

```mermaid
flowchart TB
    Root["QUIZ ARENA Platform"]

    Root --> Admin["/admin (Desktop — Admin Dashboard)"]
    Root --> Referee["/referee (Responsive Control Center:<br/>Desktop 3-col / Tablet 2-col / Mobile Single-col)"]
    Root --> Host["/host (16:9 Projector — Read-Only Display)"]
    Root --> Play["/play (Mobile First — Player Remote)"]

    subgraph AdminIA["Admin Information Architecture"]
        A_Login["/admin/login (Login)"]
        A_Dash["/admin (Dashboard)"]
        A_Events["/admin/events (Events → Event Detail)"]
        A_Comps["/admin/competitions<br/>(List → Wizard → Detail → Rounds → Scoring)"]
        A_QBank["/admin/questions<br/>(Question Bank → Editor → Question Sets)"]
        A_People["/admin/participants<br/>(Teams, Referees, Users & Roles)"]
        A_Reports["/admin/reports<br/>(Results, Score Reports, Audit Logs)"]
        A_Settings["/admin/settings (System Settings)"]
    end

    subgraph RefIA["Referee Information Architecture"]
        R_Dash["/referee (Referee Dashboard)"]
        R_Console["/referee/:competitionId/live<br/>(Responsive Stage Console:<br/>Question / Timer / Buzzer / Review / Pause)"]
        R_Drawers["Contextual Panels:<br/>Score Adjustment, Team Lock Mgmt"]
    end

    subgraph HostIA["Host Display (State-Driven Single Route)"]
        H_Live["/host/:competitionId<br/>(Auto-switches across 8 Audience-Only Views:<br/>Waiting → Round Intro → Question →<br/>Simultaneous / Buzzer → Reveal →<br/>Leaderboard → Finished)"]
    end

    subgraph PlayIA["Player Remote (State-Driven Mobile Flow)"]
        P_Join["/play (Join via Code/QR → Team Verify)"]
        P_Room["/play/:competitionId<br/>(Auto-switches across 10 Live States:<br/>Waiting → Ready → Answer / Submitted /<br/>Buzzer / Answering / Wrong / Locked /<br/>Reconnecting / Finished)"]
    end

    Admin --> AdminIA
    Referee --> RefIA
    Host --> HostIA
    Play --> PlayIA
```

> **เหตุผลด้าน IA สำหรับ Host และ Player:**
> หน้าจอ **Host** (8 หน้าจอ) และ **Player** (12 หน้าจอ) ไม่ควรให้ผู้ใช้ต้องกดเปลี่ยน URL เองระหว่างแข่ง แต่ควรเป็น **State-Driven Views** ภายใต้ Route หลัก (`/host/:competitionId` และ `/play/:competitionId`) ที่เปลี่ยนหน้าจออัตโนมัติตามสถานะจาก Server เพื่อป้องกันผู้เข้าแข่งขันหรือทีมงานกดออกนอกหน้าโดยไม่ตั้งใจ

---

## 3. Core User Flows

### 3.1 Admin Preparation Flow (สร้างและเตรียมการแข่งขัน)
```mermaid
flowchart LR
    Login["1. Login"] --> Event["2. สร้าง/เลือก Event"]
    Event --> Wizard["3. Create Competition Wizard<br/>(ข้อมูลทั่วไป → ตั้งค่ารอบ → คะแนน/เวลา)"]
    Wizard --> QSelect["4. จัดชุดข้อสอบแต่ละรอบ<br/>(เลือกเอง / Set / สุ่ม → สร้าง Snapshot)"]
    QSelect --> Teams["5. ลงทะเบียนทีม & มอบหมายกรรมการ<br/>(สร้าง Join Code / QR)"]
    Teams --> Preview["6. ตรวจสอบข้อสอบ & Readiness Check"]
    Preview --> Ready["7. สถานะ READY (ส่งต่อให้ Referee & Host)"]
```

### 3.2 Live Competition Flow — Round 1 (Simultaneous) & Round 2 (Buzzer)
```mermaid
sequenceDiagram
    participant Ref as Referee Control
    participant Srv as Authoritative Server
    participant Host as Host Projector
    participant Player as Player Mobile (N Teams)

    Note over Ref,Player: === ROUND 1: SIMULTANEOUS QUIZ ===
    Ref->>Srv: Display Question #1
    Srv->>Host: question:displayed (โจทย์ + ตัวเลือก A-D)
    Srv->>Player: question:displayed (ข้อ #1 + สถานะรอเริ่มเวลา)
    Note over Ref: กรรมการอ่านโจทย์และตัวเลือกจบ
    Ref->>Srv: START TIMER
    Srv->>Host: timer:started (นับถอยหลัง)
    Srv->>Player: timer:started (เปิดปุ่ม A/B/C/D + CONFIRM)
    Player->>Srv: player:submit_answer (เลือก + กด CONFIRM)
    Srv->>Player: answer:submitted (หน้าจอ Answer Submitted - แก้ไขไม่ได้)
    Srv->>Host: answer:submitted (อัปเดตจำนวนทีมที่ส่งแล้ว เช่น 18/20)
    Srv->>Host: timer:finished (หมดเวลาอัตโนมัติ)
    Srv->>Player: timer:finished (ปิดรับคำตอบทันที)
    Ref->>Srv: REVEAL ANSWER
    Srv->>Host: answer:revealed (ไฮไลต์เฉลย + กราฟสถิติ + อัปเดตคะแนน)
    Srv->>Player: answer:revealed (แจ้งผลถูก/ผิด/ไม่ตอบ ของทีมตน)

    Note over Ref,Player: === ROUND 2: BUZZER BATTLE (Confirmed Mode: VERBAL Only) ===
    Ref->>Srv: Display Question #1 (กรรมการอ่านโจทย์)
    Srv->>Host: question:displayed
    Srv->>Player: question:displayed (สถานะ BUZZER CLOSED — ไม่มีช่องส่งคำตอบ)
    Ref->>Srv: OPEN BUZZER (Cycle #1)
    Srv->>Host: buzzer:opened (แสดงสถานะ BUZZER OPEN)
    Srv->>Player: buzzer:opened (สถานะ BUZZER OPEN — ปุ่ม BUZZ ขนาดใหญ่พร้อมกด)
    Player->>Srv: player:buzz
    Srv->>Host: buzzer:winner (แสดงทีมที่ได้สิทธิ์ตอบ + สถานะ WAITING FOR ANSWER)
    Srv->>Player: Winner -> YOU WON (P8) / Others -> NOT SELECTED (สถานะรอฟังผล)
    Note over Player,Ref: ทีมที่ได้สิทธิ์ตอบด้วยวาจาบนเวที กรรมการตรวจเทียบ Answer Key บน R5
    alt กรรมการตัดสิน CORRECT (JUDGED_CORRECT)
        Ref->>Srv: referee:judge_buzzer (CORRECT + idempotencyKey)
        Srv->>Srv: ป้องกันตัดสินซ้ำ -> สร้าง Score Transaction ใน score_ledger + ปิดข้อ
        Srv->>Host: buzzer:judged (CORRECT) + score:updated + answer:revealed
    else กรรมการตัดสิน INCORRECT (JUDGED_INCORRECT)
        Ref->>Srv: referee:judge_buzzer (INCORRECT + idempotencyKey)
        Srv->>Srv: ป้องกันตัดสินซ้ำ -> สร้าง Score Transaction (ถ้ามี) + ตัดสิทธิ์ทีมในข้อนี้
        Srv->>Host: buzzer:judged (INCORRECT) + score:updated (ไม่แสดงรายละเอียดทีมหมดสิทธิ์ทั้งหมด)
        Srv->>Player: Winner -> Wrong Answer (P9 หมดสิทธิ์ในข้อนี้)
        Ref->>Srv: REOPEN BUZZER (Cycle #2)
        Srv->>Host: buzzer:reopened (แจ้งผู้ชม: เปิด Buzzer รอบที่ 2)
        Srv->>Player: ทีมที่ยังมีสิทธิ์ -> BUZZER OPEN เปิดใหม่
    end
```

#### รายละเอียดห่วงโซ่ Buzzer Answer Workflow (Confirmed: `VERBAL` Only)
การแข่งขัน Round 2 ใช้การตอบด้วยวาจาเท่านั้น (**ไม่มีช่องกรอกหรือส่งคำตอบผ่านมือถือใน Round 2**) โดยมีลำดับความสัมพันธ์ 6 ขั้นตอนชัดเจนดังนี้:

| ขั้นตอน | หน้าจอ / Engine ที่เกี่ยวข้อง | พฤติกรรมระบบที่ยืนยันแล้ว (`VERBAL` Mode) |
|---|---|---|
| **1. Buzzer Winner** | Server Atomic Arbiter → `buzzer:winner` | Server ตัดสินลำดับการกดแบบ Atomic Lock, บันทึก `buzzer_cycles (WON)` และ `buzzer_attempts` ทันที, Host Display แสดงทีมที่ได้สิทธิ์ตอบพร้อมสถานะ **`WAITING FOR ANSWER`** |
| **2. Player Status Screen** | Player **P8** (`YOU WON`) / ทีมอื่น (`NOT SELECTED`) | **ไม่มีช่องกรอกหรือส่งคำตอบ** — ทีมที่ชนะเห็นหน้าจอ **`YOU WON`** แจ้งให้ตอบด้วยวาจาบนเวที ส่วนทีมอื่นเห็น **`NOT SELECTED`** (และหาก Buzzer ยังไม่เปิดหรือถูกปิดจะเห็น **`BUZZER CLOSED`**) |
| **3. Verbal Answer & Review** | Referee **R5** (`Answer Review`) | แสดงชื่อทีมผู้ชนะ + รอบ Cycle #N + เฉลยอ้างอิง (Answer Key) ทีมที่ได้สิทธิ์ตอบด้วยวาจา กรรมการฟังและตรวจคำตอบ |
| **4. Referee Judgment** | Referee **R5** (`CORRECT` / `INCORRECT`) | กรรมการกดปุ่ม **`CORRECT`** หรือ **`INCORRECT`** ที่ชัดเจนพร้อมช่องเหตุผลเพิ่มเติม (Optional `judgment_reason`); ปุ่มถูกล็อกทันทีขณะส่ง (`idempotencyKey`) และ Server ตรวจ `status = 'WON' AND judgment_result IS NULL` ป้องกันการกดตัดสินซ้ำและการบันทึกผลซ้ำ บันทึกครบ: **Referee, Timestamp, Team, Question, Buzzer Cycle, ผลการตัดสิน** |
| **5. Score Transaction** | `score_ledger` + `buzzer_cycles` | บันทึกใน DB Transaction เดียวกับการตัดสิน: สร้างแถวใหม่ใน `score_ledger` (อ้างอิง `buzzer_cycle_id`) และบันทึก `points_awarded` + `score_ledger_id` กลับเข้า `buzzer_cycles` แล้ว Broadcast `buzzer:judged` + `score:updated` |
| **6. Next or Reopen Cycle** | Referee **R4** → `buzzer:reopened` | หาก `CORRECT`: ปิดข้อและไปข้อถัดไป; หาก `INCORRECT`: ตัดสิทธิ์ทีมดังกล่าวจากคำถามปัจจุบัน (แสดงรายชื่อทีมที่หมดสิทธิ์บน **Referee Control เท่านั้น** ไม่แสดงรายละเอียดการตัดสิทธิ์ทั้งหมดบน Host Display) และอนุญาตให้กรรมการกด **`REOPEN BUZZER`** สร้าง Cycle #N+1 สำหรับทีมอื่นที่ยังมีสิทธิ์ |

### 3.3 Event Separation Flow: Anti-Cheat vs. Connectivity vs. Session
```mermaid
flowchart TD
    Active["Player กำลังอยู่ในห้องแข่ง"] --> EventType{"จำแนกประเภท Event"}

    EventType -- "1. Anti-Cheat Event<br/>(TAB_HIDDEN / PAGE_HIDE / WINDOW_BLUR)" --> StrikeCheck{"นับจำนวน Strike"}
    StrikeCheck -- "ครั้งที่ 1" --> Warn["บันทึก anti_cheat_events<br/>ส่ง anti_cheat:warning → Banner เตือนผู้เล่น + แจ้ง Referee"]
    Warn --> Active
    StrikeCheck -- "ครั้งที่ 2" --> Lock["บันทึก anti_cheat_events<br/>ส่ง team:locked → หน้าจอ P10 Team Locked (ไม่หักคะแนนอัตโนมัติ)"]
    Lock --> RefReview["Referee ตรวจสอบและกด Unlock พร้อมเหตุผล (audit_logs)"]
    RefReview --> Active

    EventType -- "2. Connectivity Event<br/>(อินเทอร์เน็ตหลุด / Socket Drop)" --> Reconn["บันทึก connectivity_events (ไม่นับ Strike!)<br/>แสดงหน้าจอ P11 Reconnecting + แจ้ง Offline บน Referee"]
    Reconn -- "ต่อเน็ตสำเร็จ" --> Hydrate["บันทึก SOCKET_RECONNECTED + SESSION_RESUMED<br/>ส่ง team:reconnected + state:sync กลับสู่หน้าเดิม"]

    EventType -- "3. Session Event<br/>(เครื่องที่ 2 ล็อกอินทีมซ้ำ)" --> Dup["บันทึก session_events (DUPLICATE_SESSION_ATTEMPT)<br/>แจ้งเตือน Referee + ดำเนินการตามนโยบาย Q4.2"]
```

> **ความโปร่งใสใน UI:** ทั้งหน้าจอ Team Verification (P2) และหน้าจอ Referee Monitor (R7) ต้องแสดงข้อความชัดเจนว่า Browser สามารถตรวจจับได้เฉพาะสัญญาณระดับแท็บ/โฟกัส (ไม่สามารถรู้ว่าเปิดแอปพลิเคชันอื่นใดอยู่ และไม่สามารถจับการโกงได้ 100%) และ **การหลุดอินเทอร์เน็ตตามปกติจะไม่ถูกนับเป็น Strike อัตโนมัติ**

---

## 4. Screen Inventory (ครบทั้ง 47 หน้าจอ)

### 4.1 ADMIN Surface (19 หน้าจอ — Desktop First)

| # | ชื่อหน้าจอ | Route | บทบาทที่เข้าได้ | เป้าหมายหลักและข้อมูลสำคัญ |
|---|---|---|---|---|
| A1 | **Login** | `/admin/login` | Public | เข้าสู่ระบบสำหรับ Super Admin / Admin / Referee ด้วย Email + Password, แสดง Error ชัดเจน, ไม่มีลิงก์สมัครเอง (Closed Academic System) |
| A2 | **Dashboard** | `/admin` | Super Admin, Admin | ศูนย์บัญชาการภาพรวม: **Live Competitions** (เด่นสุดพร้อมปุ่มเปิด Console/Host), **Upcoming Competitions** (พร้อม Readiness Status), **Competition Status Summary** (`DRAFT/READY/LIVE/PAUSED/FINISHED`), **Quick Actions**, และ **Recent Activities** |
| A3 | **Events** | `/admin/events` | Super Admin, Admin | รายการกิจกรรม/งานแข่งขันทั้งหมด (เช่น งานสัปดาห์วิทยาศาสตร์ 2569), ค้นหา, กรองตามสถานะ/ปี, สร้าง Event ใหม่ |
| A4 | **Event Detail** | `/admin/events/:eventId` | Super Admin, Admin | รายละเอียดกิจกรรม, รายการ Competitions ภายใต้ Event นั้น, สรุปทีมและผู้ดูแลที่เกี่ยวข้อง |
| A5 | **Competitions** | `/admin/competitions` | Super Admin, Admin | ตารางการแข่งขันทั้งหมด แสดงสถานะ (`DRAFT`, `READY`, `LIVE`, `PAUSED`, `FINISHED`), จำนวนรอบ, จำนวนทีม, ปุ่มเปิด Host/Referee |
| A6 | **Create Competition Wizard** | `/admin/competitions/new` | Super Admin, Admin | Stepper 5 ขั้นครบวงจร: (1) ข้อมูลพื้นฐานและ Event → (2) จำนวนรอบ รูปแบบแต่ละรอบ และตั้งค่ารูปแบบตัวเลือกมือถือ Round 1 (`LETTER_ONLY` / `LETTER_AND_TEXT` พร้อม **Mobile Preview**) → (3) จัดข้อสอบแต่ละรอบ (Manual / Question Set / Random) → (4) คะแนน เวลา และการตั้งค่ารายข้อ (Override) → (5) Summary ครบถ้วนพร้อม Validation Check ก่อนสร้าง |
| A7 | **Competition Detail** | `/admin/competitions/:competitionId` | Super Admin, Admin | ศูนย์ควบคุมการเตรียมการแข่งรายการเดียว: Checklist ความพร้อมก่อนเริ่ม, ลิงก์เข้า Host Display & Referee Console, แท็บเชื่อมไปยัง Rounds/Scoring/Teams/Questions |
| A8 | **Round Configuration** | `/admin/competitions/:competitionId/rounds` | Super Admin, Admin *(เฉพาะ Admin — Confirmed Q5.5)* | เพิ่ม/ลบ/ลากเรียงลำดับรอบ, เลือกรูปแบบ (`Simultaneous` / `Buzzer`), ตั้งเวลาระดับรอบ, ตั้งค่า **Round 1 Mobile Option Display** (`LETTER_ONLY` / `LETTER_AND_TEXT` พร้อม **Mobile Preview** — ไม่เพิ่มการตั้งค่ารายข้อโดยอัตโนมัติ และป้องกันไม่ให้การแก้หลังเริ่มแข่งกระทบข้อปัจจุบัน), จัดชุดข้อสอบของแต่ละรอบ (Manual / Set / Random) และปุ่ม Preview ก่อนแข่ง |
| A9 | **Score Configuration** | `/admin/competitions/:competitionId/scoring` | Super Admin, Admin | ตั้งค่าคะแนนถูก/ผิด/ไม่ตอบ/Bonus แยกตามรอบ, Override คะแนนและเวลารายข้อ, ตั้งเกณฑ์การจัดอันดับ (Ranking Rules) |
| A10 | **Question Bank** | `/admin/questions` | Super Admin, Admin | คลังข้อสอบกลางที่รองรับ Workflow จริง: Live Search, Multi-Filter (หมวดวิชา/ความยาก/ประเภท/แท็ก), **Bulk Selection**, **Slide-over Question Preview (16:9)**, เชื่อมโยง **Question Set Management**, และ **Quick Add to Competition Round** เพื่อส่งข้อสอบเข้ารอบการแข่งขันอย่างรวดเร็ว |
| A11 | **Question Editor** | `/admin/questions/:id/edit` & `/new` | Super Admin, Admin | ฟอร์มสร้าง/แก้ไขข้อสอบพร้อม **Live Host Preview (16:9)** และ **Mobile Preview** ด้านขวา รองรับ **สมการ LaTeX (KaTeX) ตั้งแต่เฟสแรก**, ตัวเลือก A–D+, อัตนัย/คำตอบสั้น, ภาพประกอบ และคำอธิบายเฉลย |
| A12 | **Question Set Management** | `/admin/question-sets` | Super Admin, Admin | สร้างและจัดการชุดข้อสอบสำเร็จรูป (Curated Sets) เช่น "ชุดฟิสิกส์ ม.ปลาย ชุด A" เพื่อนำไปใส่ในรอบการแข่งขันได้ในคลิกเดียว |
| A13 | **Team Management** | `/admin/competitions/:competitionId/teams` | Super Admin, Admin | เพิ่ม/แก้ไข/Import ทีม (ชื่อทีม, สถาบัน, รหัสทีม), สร้าง/รีเซ็ต Join Code และพิมพ์ QR Code สำหรับวางบนโต๊ะผู้เข้าแข่งขัน |
| A14 | **Referee Management** | `/admin/competitions/:competitionId/referees` | Super Admin, Admin | มอบหมายกรรมการเข้าคุมการแข่งขันแต่ละรายการ และกำหนดสิทธิ์ย่อยเฉพาะรายการ (เช่น สิทธิ์ปรับคะแนน, สิทธิ์ปลดล็อกทีม) |
| A15 | **User Management** | `/admin/users` | Super Admin | จัดการบัญชี Super Admin, Admin, Referee; กำหนด Role/Permission; เปิด-ปิดการใช้งานบัญชี |
| A16 | **Results** | `/admin/competitions/:competitionId/results` | Super Admin, Admin, Referee* | สรุปอันดับสุดท้ายของแต่ละการแข่งขัน, ตารางคะแนนรวมและคะแนนแยกตามรอบ, สถิติความแม่นยำรายข้อ |
| A17 | **Score Reports** | `/admin/reports/scores` | Super Admin, Admin | รายงานคะแนนเชิงลึกแบบ Export ได้ (CSV / PDF / Print View), แสดงรายละเอียดการได้คะแนนรายข้อและการปรับคะแนน Manual |
| A18 | **Audit Logs** | `/admin/audit-logs` | Super Admin, Admin | บันทึกเหตุการณ์ตรวจสอบย้อนหลังทั้งหมด (ปรับคะแนนพร้อมเหตุผล, ล็อก/ปลดล็อกทีม, เปลี่ยนสถานะการแข่ง, แก้ไขกติกา) กรองตามผู้ใช้/ประเภท/เวลา |
| A19 | **Settings** | `/admin/settings` | Super Admin | ตั้งค่าระบบส่วนกลาง: นโยบาย Auto-Pause เมื่อ Host หลุด, นโยบาย Anti-Cheat, ตราสัญลักษณ์/ชื่อองค์กรบน Host Display, ค่าเริ่มต้นระบบ |

### 4.2 HOST Surface (8 หน้าจอ — 16:9 Large Display / Projector Only)

> **กฎเหล็ก:** ไม่มี Navigation Bar, ไม่มีปุ่ม Control, ไม่มีเฉลยหลุดก่อนเวลา, ออกแบบเพื่อการอ่านระยะไกลบนจอ 1920×1080 / 4K

| # | ชื่อหน้าจอ | State Trigger | สิ่งที่แสดงบนจอโปรเจกเตอร์ |
|---|---|---|---|
| H1 | **Competition Waiting Screen** | `WAITING / READY` | ชื่อการแข่งขัน + ชื่อ Event, โลโก้, QR Code & รหัสเข้าร่วม (เปิด/ปิดได้), จำนวนทีมที่เชื่อมต่อแล้วและรายชื่อทีมที่พร้อม (Grid แบบสะอาดตา) |
| H2 | **Round Intro Screen** | `ROUND_INTRO` | หมายเลขและชื่อรอบ, รูปแบบการแข่ง (Simultaneous / Buzzer), จำนวนข้อ, กติกาคะแนนและเวลาของรอบนี้แบบสรุปเข้าใจง่ายใน 3 วินาที |
| H3 | **Question Display Screen** | `QUESTION_DISPLAYED` | หมายเลขข้อ (`ข้อที่ 3 / 15`), ชื่อรอบ, คะแนนของข้อนี้, เนื้อหาโจทย์ขนาดใหญ่ + ภาพประกอบ (ถ้ามี) + ตัวเลือก A/B/C/D, ป้ายสถานะ **"เตรียมพร้อม / รอเริ่มจับเวลา"** |
| H4 | **Simultaneous Quiz Screen** | `TIMER_RUNNING` (Round 1) | โจทย์ + ตัวเลือกคงตำแหน่งเดิมไม่กระโดด + **Progress Bar & ตัวเลขจับเวลาถอยหลังขนาดใหญ่** (เปลี่ยนสี Warning เมื่อ ≤ 10 วิ, Danger เมื่อ ≤ 5 วิ) + ตัวนับจำนวนทีมที่ส่งคำตอบแล้ว (`14 / 20 ทีม`) |
| H5 | **Buzzer Battle Screen** | `BUZZER_OPEN` / `BUZZER_WINNER` / `BUZZER_CLOSED` (Round 2) | **Audience-First Only:** แสดงโจทย์, ป้ายสถานะ Buzzer (`BUZZER OPEN` / `WAITING FOR ANSWER` / `BUZZER CLOSED`), Banner ประกาศ **ทีมที่ได้สิทธิ์ตอบ**, **ผลการตัดสิน** (`CORRECT` / `INCORRECT`) และ **คะแนนที่เกี่ยวข้อง** (**ไม่แสดงรายละเอียดการตัดสิทธิ์ทั้งหมด, ไม่แสดง Anti-Cheat หรือสถานะภายใน**) |
| H6 | **Answer Reveal Screen** | `ANSWER_REVEALED` | ไฮไลต์ตัวเลือกที่ถูกต้องด้วยสี Success (`#20C997`), แสดงสัดส่วนทีมที่เลือกแต่ละข้อ (Bar Chart สะอาดตา) หรือสถานะผู้ตอบถูกในรอบ Buzzer, แสดงคำอธิบายเฉลยสั้นๆ (ถ้ามี) |
| H7 | **Leaderboard Screen** | `LEADERBOARD` | **Top 3 Showcase Cards** แบบเรียบหรู + **Full Ranking Table** แสดงคะแนนรวม, คะแนนแยกตามรอบ (`R1`, `R2`), การเปลี่ยนแปลงอันดับ (`▲`/`▼`/`—`), สลับมุมมองรวม/รายรอบได้โดยกรรมการ และรองรับ Auto-pagination เมื่อมีทีมจำนวนมาก (Animation น้อยที่สุด) |
| H8 | **Competition Finished Screen** | `FINISHED` | แสดงสรุปผลการแข่งขันอย่างเป็นทางการ: แท่นอันดับ Top 3 (Podium Card แบบเรียบหรู) + ตารางสรุปทุกทีม + ข้อความปิดการแข่งขัน |

### 4.3 REFEREE Surface (8 หน้าจอ / Modules — Responsive Control Center)

> **เหตุผลการออกแบบ UX:** ในการแข่งจริง กรรมการไม่มีเวลาคลิกสลับหน้าเว็บไปมาหลายหน้า เราจึงออกแบบ **Referee Dashboard (R1)** เป็นหน้าเลือกรายการแข่งขัน และรวม **R2–R8** ไว้เป็น **Responsive Live Control Workspace เดียวกัน** ที่ปรับ Layout ตาม Viewport (Desktop 3 คอลัมน์ / Tablet 2 คอลัมน์หรือ Collapsible Side Panel / Mobile Single-Column เรียงตามขั้นตอนการทำงาน) โดย **ไม่เปลี่ยน Permission หรือ Logic ของการแข่งขัน** และรักษาคำสั่งหลัก (`START TIMER`, `OPEN BUZZER`, `CORRECT`, `INCORRECT`, `REOPEN BUZZER`) ให้อยู่ในตำแหน่งที่กดได้ทันทีโดยไม่ต้องเลื่อนหา

| # | ชื่อหน้าจอ / Module | ตำแหน่งใน Workspace | หน้าที่และการควบคุม |
|---|---|---|---|
| R1 | **Referee Dashboard** | `/referee` | รายการแข่งขันที่ได้รับมอบหมาย แสดงสถานะ (`READY`, `LIVE`, `PAUSED`), ปุ่มเข้าสู่ห้องควบคุม (Open Console) และปุ่มเปิดหน้าจอโปรเจกเตอร์ในหน้าต่างใหม่ (Launch Host Display) |
| R2 | **Question Control** | Center Top + Left Panel/Drawer | รายการข้อสอบทั้งหมดในรอบ (ดูสถานะ Completed / Current / Pending), แสดงโจทย์และ **เฉลย (เฉพาะกรรมการเห็น)**, ปุ่ม `DISPLAY QUESTION`, `REVEAL ANSWER`, `SHOW LEADERBOARD`, `NEXT QUESTION` |
| R3 | **Timer Control** | Pinned Primary Control Zone (Round 1) | แสดงเวลาคงเหลือแบบ Server-synced, ปุ่ม **`START TIMER`**, `STOP / FINISH EARLY` (มี Confirm), แสดงสถานะการส่งคำตอบของแต่ละทีมแบบ Real-time (`ส่งแล้ว / ยังไม่ส่ง / ถูกล็อก`) |
| R4 | **Buzzer Control** | Pinned Primary Control Zone (Round 2) | ปุ่ม **`OPEN BUZZER`**, `CLOSE BUZZER`, **`REOPEN BUZZER`**, แสดงชื่อทีมผู้ชนะ + Reaction Timestamp ระดับ ms และประวัติ Buzzer Cycle ของข้อนี้ (**แสดงรายชื่อทีมที่หมดสิทธิ์ `eliminated_team_ids` เฉพาะในจอกรรมการเท่านั้น**) |
| R5 | **Answer Review** | Center Main Panel | ใน Round 1: แสดงสรุปคำตอบของทุกทีมก่อนและหลัง Reveal; ใน Round 2 (`VERBAL` Only): แสดงเฉลยอ้างอิงพร้อมปุ่มตัดสินขนาดใหญ่ชัดเจน **`CORRECT`** และ **`INCORRECT`** + ช่องกรอกเหตุผลเพิ่มเติม (Optional) พร้อมระบบล็อกปุ่มป้องกันการกดตัดสินซ้ำ |
| R6 | **Score Adjustment** | Slide-over Drawer / Modal | เลือกทีม, ระบุจำนวนคะแนนบวก/ลบ, **ช่องกรอกเหตุผลแบบบังคับ (Required)**, แสดงยอดคะแนนก่อนและหลังปรับ, บันทึกลง `score_ledger` + `audit_logs` ทันที |
| R7 | **Team Lock Management** | Right Panel/Drawer + Unlock Modal | รายชื่อทีมทั้งหมดแยกแสดงสถานะชัดเจน 3 หมวด: **Connectivity** (Online/Offline — ไม่ใช่ Strike), **Anti-Cheat** (Strike Count / `LOCKED`), **Session** (Duplicate Alert); ปุ่มล็อกชั่วคราวหรือปลดล็อกทีมพร้อม **ช่องกรอกเหตุผลแบบบังคับ (Required)** |
| R8 | **Competition Pause / Resume** | Top Global Header Bar | ปุ่ม `PAUSE COMPETITION` / `RESUME COMPETITION` ที่เข้าถึงได้ตลอดเวลา พร้อม Banner แจ้งเหตุผลเมื่อระบบ Pause อัตโนมัติ (เช่น Host หลุด) และตัวบ่งชี้สถานะการเชื่อมต่อของ Host Display (`Host Online / Offline`) |

### 4.4 PLAYER Surface (12 หน้าจอ — Mobile First Remote)

> **เหตุผลการออกแบบ UX:** โทรศัพท์ 1 เครื่องต่อ 1 ทีม ใช้กลางห้องแข่งขันจริง ต้องเน้น **Zero-Clutter, Thumb-Zone Ergonomics, High-Contrast Status Feedback** และโหลดเบาที่สุด

| # | ชื่อหน้าจอ | State Trigger | องค์ประกอบบนหน้าจอมือถือ |
|---|---|---|---|
| P1 | **Join Competition** | `/play` | ช่องกรอก Competition Code (6 หลัก ขนาดใหญ่พิมพ์ง่าย) หรือปุ่มสแกน QR Code จากกล้องมือถือ |
| P2 | **Team Verification** | Post-Code Entry | เลือกทีมหรือกรอก Team PIN/รหัสทีม, แสดงชื่อทีม + สถาบันให้กด **“ยืนยันเข้าร่วมในนามทีมนี้”** พร้อมแจ้งเตือนกติกาห้ามสลับหน้าจออย่างโปร่งใส |
| P3 | **Waiting Room** | `WAITING` | ชื่อทีม + สถานะเชื่อมต่อสีเขียว (`เชื่อมต่อแล้ว`), ชื่อการแข่งขัน, ข้อความ "รอกรรมการเริ่มการแข่งขัน", แถบสถานะเล็กด้านบน |
| P4 | **Ready Screen** | `QUESTION_DISPLAYED` / `ROUND_INTRO` / `BUZZER_CLOSED` | หมายเลขข้อ (`ข้อที่ 3`), ชื่อรอบ, ป้ายสถานะ **"ดูโจทย์บนจอใหญ่ — เตรียมพร้อม"** (ใน Round 2 แสดง **`BUZZER CLOSED`** อย่างชัดเจนเพื่อป้องกันการกดก่อนเวลา) |
| P5 | **Simultaneous Answer** | `TIMER_RUNNING` (Round 1) | แถบเวลาถอยหลังด้านบน, หมายเลขข้อ, ปุ่มตัวเลือกตามโหมดที่ตั้งค่าของรอบ 1: **`LETTER_ONLY`** (ปุ่มรหัสขนาดใหญ่ `A / B / C / D` แบบ 2×2) หรือ **`LETTER_AND_TEXT`** (การ์ดรหัสพร้อมข้อความตัวเลือกเรียงแนวตั้งอ่านง่าย ตรงกับ `snapshot_options`), และปุ่ม **`ยืนยันคำตอบ (CONFIRM)`** แบบ Sticky ด้านล่าง (Disabled จนกว่าจะเลือกตัวเลือก และห้ามแก้ไขหลังยืนยัน) |
| P6 | **Answer Submitted** | Post-Confirm (Round 1) | ไอคอน Success ชัดเจน, แสดงรหัสตัวเลือกที่ทีมส่งไปแล้ว (เช่น `ส่งคำตอบ: B` อ้างอิง `selected_option_key`), ข้อความ **"บันทึกคำตอบแล้ว ไม่สามารถแก้ไขได้ — รอหมดเวลาและเฉลย"** |
| P7 | **Buzzer Screen** | `BUZZER_OPEN` (Round 2) | ป้ายสถานะ **`BUZZER OPEN`** + หน้าจอโฟกัสเต็มพื้นที่ด้วย **ปุ่ม `BUZZ` ขนาดยักษ์กลางพื้นที่นิ้วโป้ง** ตอบสนองทันทีเมื่อแตะ (**ไม่มีช่องกรอกหรือส่งคำตอบใน Round 2**) |
| P8 | **Answering Screen** | `BUZZER_WINNER` (Round 2) | **ไม่มีช่องกรอกหรือส่งคำตอบ (Verbal Only):** สำหรับทีมผู้ชนะแสดงพื้นผิวไฮไลต์สี Success/Primary พร้อมสถานะขนาดใหญ่ **`YOU WON`** — *"ทีมของคุณได้สิทธิ์ตอบ! กรุณาตอบคำถามด้วยวาจากับกรรมการ"*; สำหรับทีมอื่นแสดงสถานะ **`NOT SELECTED`** — แสดงชื่อทีมที่ได้สิทธิ์ตอบและรอผลการตัดสิน |
| P9 | **Wrong Answer** | หลังกรรมการตัดสิน `INCORRECT` (Round 2) | แสดงสถานะสี Danger แบบสุภาพ **`INCORRECT — หมดสิทธิ์กด Buzzer ในข้อนี้`**, ปิดปุ่ม BUZZ ถาวรเฉพาะข้อนี้ (ยังคงปุ่มกดไม่ได้เมื่อ `REOPEN BUZZER`) และรอดำเนินการข้อถัดไป |
| P10 | **Team Locked** | `team:locked` | แสดงไอคอนแม่กุญแจสี Warning/Danger, แจ้งเหตุผลที่ระบบล็อกชั่วคราว (เช่น ตรวจพบการออกจากหน้าจอครั้งที่ 2), ข้อความ **"กรุณาแจ้งกรรมการเพื่อปลดล็อก — ไม่ได้ถูกตัดสิทธิ์"** |
| P11 | **Reconnecting** | Socket Disconnected | Overlay/หน้าจอสถานะสี Warning พร้อม Spinner เรียบง่าย, ข้อความ **"กำลังเชื่อมต่อใหม่... กรุณาอย่าปิดหน้านี้"** (เก็บ Session เดิมไว้) |
| P12 | **Competition Finished** | `FINISHED` | สรุปผลของทีมตนเอง: คะแนนรวม, อันดับสุดท้าย (ถ้าเปิดแสดง), ข้อความขอบคุณที่เข้าร่วมการแข่งขัน |

---

## 5. Wireframe Descriptions (โครงสร้างหน้าจอสำคัญพร้อมเหตุผลการออกแบบ)

### 5.1 Admin Dashboard, Question Bank & Setup Wizard (Desktop — 1280px+)
- **App Shell หลัก:** Left Sidebar คงที่กว้าง `240px` (พื้นหลัง `#111C30`, เส้นขอบขวา `1px solid #24344D` [`--border-subtle`]) + Top Context Header สูง `64px` (Breadcrumb + **TH/EN Language Switcher** + User Role Badge) + Main Canvas (`#0B1120`, Padding `24–32px`, Max Width `1440px`)
- **เหตุผล:** Sidebar แบบ 240px คงที่ช่วยให้ Admin สลับระหว่าง `Dashboard`, `Competitions`, `Question Bank`, `Teams`, และ `Reports` ได้ใน 1 คลิก โดยไม่ซ้อน Card เกิน 2 ชั้น (`Background → Surface Card`)

#### A. Admin Dashboard (A2) — Operational Command Overview
จัดวางเป็น 4 โซนชัดเจนตามลำดับความเร่งด่วนในการทำงานจริง:
1. **Live Competitions Banner / Priority Strip (บนสุด — แสดงเฉพาะเมื่อมีรายการ `LIVE` หรือ `PAUSED`):** แสดงชื่อรายการ, รอบ/ข้อปัจจุบัน, จำนวนทีม Online, สถานะ Host พร้อมปุ่มลัด `เข้า Referee Console` และ `เปิด Host Display`
2. **Competition Status Strip (แถว KPI 5 สถานะแบบกะทัดรัด):** แสดงจำนวนรายการแยกตามสถานะ `LIVE`, `PAUSED`, `READY`, `DRAFT`, `FINISHED` คลิกเพื่อกรองไปหน้ารายการ Competitions ได้ทันที
3. **2-Column Main Operational Grid (65% / 35%):**
   - *ซ้าย (65%) — Upcoming Competitions:* ตาราง/รายการงานที่กำลังจะแข่ง แสดงวันเวลา, จำนวนรอบ, **Readiness Indicator** (เช่น ครบข้อสอบแล้ว / ขาดรายชื่อทีม), และปุ่ม Action ตรงจุด (`ตั้งค่าต่อ` หรือ `พร้อมเริ่มแข่ง`)
   - *ขวา (35%) — Quick Actions & Recent Activities:*
     - **Quick Actions Card:** ปุ่มทางลัด 4 งานหลัก (`+ สร้างการแข่งขันใหม่`, `+ เพิ่มข้อสอบ`, `จัดการชุดข้อสอบ`, `ดู Audit Logs`)
     - **Recent Activities Feed:** ไทม์ไลน์กิจกรรมล่าสุด (เช่น เพิ่มข้อสอบ 10 ข้อ, สร้าง Snapshot รอบ 1, กรรมการปลดล็อกทีม) พร้อมผู้กระทำและเวลา
- **เหตุผล:** ลดความหนาแน่นของ Dashboard แบบ Template ทั่วไป (ไม่ใส่กราฟตกแต่งที่ไม่ได้ใช้งาน) และเน้นให้ Admin เห็นงานที่กำลังแข่งและงานที่ใกล้แข่งทันทีภายใน 2 วินาที

#### B. Question Bank (A10) & Question Editor (A11) — Real Authoring Workflow
- **Question Bank Layout:**
  - *Toolbar ด้านบน:* ช่อง **Search** (ค้นหาโจทย์/แท็ก/รหัส), ชุด **Filter Bar** (หมวดวิชา `Subject`, ความยาก `Easy/Medium/Hard`, ประเภทข้อสอบ, ชุดข้อสอบ `Question Set`, สถานะ), ปุ่มสลับไป **Question Set Management (A12)** และปุ่ม `+ สร้างข้อสอบใหม่`
  - *Data Table พร้อม Bulk Selection:* คอลัมน์ Checkbox เลือกทีละข้อหรือเลือกทั้งหมดในหน้า, เนื้อหาโจทย์ (Truncated 2 บรรทัด), หมวดวิชา, ความยาก, ประเภท, จำนวนครั้งที่เคยถูกนำไปแข่ง, ปุ่ม `Preview` และ `Edit`
  - *Floating Bulk Action Bar (ปรากฏที่ขอบล่างเมื่อเลือก >= 1 ข้อ):* แสดงจำนวนที่เลือก พร้อมปุ่ม **`เพิ่มเข้าสู่รอบการแข่งขัน (Quick Add to Round)`**, **`เพิ่มเข้า Question Set`**, และ **`Archive`** — เมื่อกด Quick Add จะเปิด Modal เลือก Competition + Round เป้าหมาย และสร้าง Snapshot เข้าไปได้ทันที
  - *Slide-over Question Preview Drawer:* คลิกที่แถวหรือปุ่ม Preview เพื่อดูหน้าตาข้อสอบในกรอบจำลอง **16:9 Host Display** พร้อมเฉลยและคำอธิบายด้านขวาโดยไม่ต้องเปลี่ยนหน้า
- **Question Editor (A11) — Split View 55% / 45%:**
  - ซ้าย (55%): ฟอร์มกรอกโจทย์, หมวดวิชา, ความยาก, ประเภท, ตัวเลือก A–D พร้อม Radio เลือกเฉลย, อัปโหลดรูป, คำอธิบายเฉลย
  - ขวา (45%): **Live Projector Preview (16:9 Scaled Box)** แสดงตัวอย่างเหมือนหน้าจอ Host จริง
- **เหตุผล:** ในงานวิชาการจริง Admin ต้องคัดข้อสอบจำนวนมาก (30–100 ข้อ) การมี Bulk Selection + Slide-over Preview + Quick Add to Round ช่วยลดเวลาเตรียมงานลงอย่างมากและลดโอกาสเลือกข้อสอบผิด

#### C. Create Competition Wizard (A6) — 5-Step Guided Setup with Validation
ออกแบบเป็น **5-Step Horizontal Stepper** ด้านบน + พื้นที่ตั้งค่าตรงกลาง + Sticky Footer Bar (`ย้อนกลับ`, `บันทึกฉบับร่าง Draft`, `ถัดไป / สร้างการแข่งขัน`):
1. **Step 1 — ข้อมูลทั่วไปและกิจกรรม:** เลือก Event, ชื่อการแข่งขัน, รหัสเข้าร่วม (Auto-generate/แก้ไขได้), นโยบาย Host Disconnect และ Ranking เบื้องต้น
2. **Step 2 — โครงสร้างรอบการแข่งขันและรูปแบบตัวเลือกมือถือ Round 1:** กำหนดจำนวนรอบ, เพิ่ม/ลบ/ลากเรียงลำดับรอบ, ตั้งชื่อรอบ และเลือกรูปแบบแต่ละรอบ (`SIMULTANEOUS_QUIZ` / `BUZZER_BATTLE`)
   - สำหรับรอบรูปแบบ `SIMULTANEOUS_QUIZ` (Round 1) แสดงส่วนตั้งค่า **Player Remote Option Display Mode** 2 รูปแบบระดับรอบ (ไม่เพิ่มการตั้งค่ารายข้อโดยอัตโนมัติ):
     - **`LETTER_ONLY`**: แสดงเฉพาะปุ่ม `A / B / C / D`
     - **`LETTER_AND_TEXT`**: แสดงรหัสตัวเลือกพร้อมข้อความตัวเลือก
   - แสดง **Interactive Mobile Preview (375px Frame)** ข้างตัวเลือกทันที เพื่อให้ผู้ตั้งค่าตรวจสอบการแสดงผลบนหน้าจอมือถือ (รวมถึงความยาวข้อความภาษาไทยและปุ่ม `CONFIRM`) ก่อนบันทึก พร้อมคำอธิบายชัดเจนว่าหากแก้ไขหลังเริ่มแข่งแล้วจะไม่กระทบคำถามที่กำลังดำเนินอยู่
3. **Step 3 — จัดชุดข้อสอบแต่ละรอบ:** แสดงแท็บแยกตามรอบที่สร้างใน Step 2 เพื่อกำหนดจำนวนข้อสอบและเลือกวิธีจัดข้อสอบได้ 3 แบบ (ใช้ผสมกันได้):
   - `Manual`: เลือกข้อสอบเองจาก Question Bank ผ่าน Picker Modal
   - `Question Set`: เลือกชุดข้อสอบสำเร็จรูปที่เตรียมไว้
   - `Random`: กำหนดเงื่อนไขสุ่ม (หมวดวิชา + ระดับความยาก + จำนวนข้อ) พร้อมแสดงตัวเลขข้อสอบที่พร้อมสุ่มในคลังแบบ Real-time
   - รองรับจัดลำดับข้อสอบและ Preview โจทย์ (ทั้ง 16:9 Host Preview และ Mobile Preview ตามโหมดที่เลือกใน Step 2) ก่อนไปขั้นตอนถัดไป
4. **Step 4 — คะแนน เวลา และการตั้งค่ารายข้อ:** ตั้งค่าเริ่มต้นระดับรอบ (คะแนนถูก/ผิด/ไม่ตอบ/Bonus และเวลาตอบ) + ปุ่มกางตาราง **Per-Question Override** เพื่อให้กรรมการแก้คะแนนหรือเวลาเฉพาะบางข้อได้ทันที *(หมายเหตุ: Per-Question Override ครอบคลุมเฉพาะคะแนนและเวลา ไม่เพิ่มการ Override รูปแบบการแสดงตัวเลือกมือถือรายข้อ)*
5. **Step 5 — สรุปและตรวจสอบความถูกต้อง (Summary & Validation):**
   - แสดง **Summary Card** ครบทุกรอบ: จำนวนรอบ, รูปแบบ, รูปแบบการแสดงตัวเลือกมือถือของ Round 1 (`LETTER_ONLY` / `LETTER_AND_TEXT`), จำนวนข้อต่อรอบ, ช่วงคะแนน, เวลาโดยประมาณ และนโยบายระบบ
   - แสดง **Validation Checklist Panel**: หากพบข้อผิดพลาด (เช่น รอบที่ 2 ยังไม่มีข้อสอบ, ข้อสอบในคลังไม่พอตามเงื่อนไขสุ่ม, ไม่ได้กรอกเวลาตอบในรอบ Simultaneous, คะแนนว่าง, ข้อสอบในโหมด `LETTER_AND_TEXT` มีตัวเลือกที่ไม่มีข้อความ) จะแสดงรายการ Error สี Danger (`#EF5350`) พร้อมปุ่ม **`ไปแก้ไข →`** เพื่อกระโดดกลับไปยัง Step นั้นทันที และล็อกปุ่ม `ยืนยันสร้างการแข่งขัน` จนกว่าจะผ่านครบทุกข้อ
- **เหตุผล:** การสร้างการแข่งขันมีพารามิเตอร์ที่ผูกพันกันหลายขั้น การมี Mobile Preview และ Summary พร้อม Validation Checklist ก่อนสร้าง Snapshot ช่วยป้องกันความผิดพลาดที่มักไปพบหน้างานจริง

### 5.2 Referee Control Workspace — Responsive Layout & Breakpoints (Confirmed: `RESPONSIVE`)

> **หลักการ Responsive:** ใช้ **Workspace เดียวกัน** ปรับโครงสร้างตาม Viewport โดยรองรับทั้ง **Portrait และ Landscape** ไม่บังคับย่อ Desktop Layout ลงหน้าจอเล็ก และ **การเปลี่ยน Layout ต้องไม่เปลี่ยน Permission หรือ Business Logic ของการแข่งขัน** ปุ่มคำสั่งสำคัญระหว่างแข่ง (**`START TIMER`**, **`OPEN BUZZER`**, **`CORRECT`**, **`INCORRECT`**, **`REOPEN BUZZER`**) ต้องมองเห็นเด่นชัดและเข้าถึงได้ทันทีโดยไม่ต้องเลื่อนหา

| Breakpoint | อุปกรณ์เป้าหมาย | รูปแบบ Layout | พฤติกรรม Panel และการวางคำสั่งหลัก |
|---|---|---|---|
| **Desktop** (`>= 1280px`) | Laptop / PC โต๊ะกรรมการหลัก | **3-Column Workspace** | แสดงครบทั้ง 3 ส่วนพร้อมกัน: **คอลัมน์ซ้าย (`260px`)** Competition Status & Question Queue (ยุบเป็น Icon Rail `48px` ได้) + **คอลัมน์กลาง (`Flexible`)** Question / Current Activity & Answer Key + **คอลัมน์ขวา (`320px`)** Control Panel (ปุ่มควบคุมหลัก + Teams & Alerts Tabs) หรือวาง Primary Action Deck ตรึงด้านล่างคอลัมน์กลางเพื่อควบคุมได้ในสายตาเดียว |
| **Tablet** (`768px – 1279px` — Portrait & Landscape) | iPad / Tablet กรรมการ | **2-Column Layout (Landscape) หรือ Collapsible Side Panel (Portrait)** | **Landscape (`1024–1279px`):** คอลัมน์ซ้าย/กลางแสดง Question, Answer Key และ **Pinned Primary Control Bar** (`START TIMER` / `OPEN BUZZER` / `CORRECT` / `INCORRECT` / `REOPEN BUZZER`) + คอลัมน์ขวา (`280px`) แสดง Teams & Alerts; Question Queue ยุบเป็น Collapsible Left Drawer<br/>**Portrait (`768–1023px`):** แสดง Current Question + Answer Key + **Pinned Primary Control Bar (Sticky)** เต็มความกว้าง พร้อมปุ่มเปิด Collapsible Side Panels (Question Queue ด้านซ้าย / Teams & Alerts ด้านขวาพร้อม Unread Badge) — **กรรมการไม่ต้องเลื่อนหน้าจอเพื่อค้นหาปุ่มคำสั่งหลัก** |
| **Mobile** (`< 768px` — Portrait & Landscape) | Smartphone กรรมการ | **Single-Column Workflow-Ordered Layout** | **ไม่ย่อ Desktop Layout ลงโดยตรง** — จัดลำดับจากบนลงล่างตามขั้นตอนการทำงานจริง:<br/>1. **Compact Status Header:** สถานะ `LIVE/PAUSED`, Host Online/Offline, ปุ่ม `PAUSE/RESUME`<br/>2. **Current Question & Answer Key Card:** ข้อปัจจุบัน + เฉลย (ยุบ/ขยายรายละเอียดโจทย์ได้หากยาว)<br/>3. **Sticky Primary Action Dock (ตรึงอยู่ขอบล่างเสมอ):** ปุ่มคำสั่งหลักขนาดใหญ่ (`>= 48px`) ตาม State ปัจจุบัน (`START TIMER` / `OPEN BUZZER` / `CORRECT` & `INCORRECT` / `REOPEN BUZZER`)<br/>4. **Collapsible Accordion / Bottom Sheet Tabs:** รายการข้อสอบ, รายชื่อทีม & Lock/Unlock, ปรับคะแนน, และ Alerts — **สิทธิ์และ Logic ครบถ้วนเท่า Desktop 100%** |

**ข้อกำหนดคุณภาพ Responsive สำหรับ Referee Control:**
- **Zero Overlap / Zero Overflow:** ปุ่มคำสั่งและตัวเลขจับเวลาใช้ Flex/Grid ที่ปรับ Wrap อย่างมีระเบียบ หลีกเลี่ยงข้อความล้น Card ในทุกขนาดหน้าจอ
- **Touch Target Ergonomics:** ปุ่มควบคุมหลัก (`START TIMER`, `OPEN BUZZER`, `CORRECT`, `INCORRECT`, `REOPEN BUZZER`) มีความสูงขั้นต่ำ `48px–56px` และระยะห่างระหว่างปุ่ม `CORRECT` กับ `INCORRECT` อย่างน้อย `12px–16px` เพื่อลดโอกาสกดผิด
- **Double-Judgment Guard:** เมื่อกด `CORRECT` หรือ `INCORRECT` ปุ่มทั้งคู่เข้าสู่ Loading/Disabled ทันทีจนกว่า Server ยืนยันผล เพื่อป้องกันการกดซ้ำและการบันทึกผลซ้ำ
- **Orientation Support:** ทดสอบการหมุนหน้าจอทั้ง Portrait และ Landscape บน Tablet และ Mobile โดยยังคง State การแข่งขันเดิมไม่รีเฟรชหน้า
- **รายละเอียดส่วนประกอบหลัก:**
  - *Top Status Strip:* ชื่อการแข่งขัน + ชื่อรอบ | สถานะ (`LIVE / PAUSED`) | สถานะ Host Projector (`🟢 Host Online` / `🔴 Host Offline`) | ปุ่ม `PAUSE` / `RESUME` | ปุ่มเปิด Host Display
  - *Question & Answer Key Zone:* เนื้อหาโจทย์ปัจจุบัน + เฉลยเฉพาะกรรมการ + ประวัติ Buzzer Cycle และ **รายชื่อทีมที่หมดสิทธิ์ตอบในคำถามปัจจุบัน (`eliminated_team_ids`)** (แสดงเฉพาะบน Referee Control)
  - *Teams & Alerts Monitor:* แยกแท็กชัดเจนระหว่าง `Anti-Cheat`, `Connectivity` (ไม่นับ Strike), และ `Session` พร้อมข้อความอธิบายข้อจำกัดของ Browser อย่างโปร่งใส
- **เหตุผล:** กรรมการสามารถควบคุมการแข่งขันได้อย่างแม่นยำไม่ว่าจะใช้ Laptop บนโต๊ะควบคุม, Tablet ถือเดินหน้าเวที, หรือ Smartphone โดยไม่เสียสิทธิ์การใช้งานและไม่ต้องเลื่อนหาปุ่มสำคัญกลางจังหวะเกม

### 5.3 Host Projector Display — Audience-First Design (16:9 — 1920×1080 / 4K Safe Area)
- **กฎเหล็กด้านเนื้อหา (Audience-First Filtering):** แสดงเฉพาะสิ่งที่ผู้ชมและผู้เข้าแข่งขันควรเห็นบนเวทีเท่านั้น — **ห้ามแสดง** เมนู Admin, ปุ่มควบคุม, เฉลยก่อนเวลา, รายละเอียดทีมที่หมดสิทธิ์ตอบทั้งหมด, รายละเอียด Anti-Cheat/Strike, หรือสถานะทีมถูก Lock
- **Safe Area Padding:** เว้นขอบรอบด้านอย่างน้อย `48px–64px` เผื่ออาการ Overscan ของโปรเจกเตอร์
- **Top Bar (`80px`):** ชื่อรอบ (ซ้าย) | หมายเลขข้อ `ข้อที่ 04 / 20` + ป้ายคะแนน `+10 คะแนน` (กลาง) | ตัวเลขจับเวลาถอยหลังขนาดใหญ่ `00:25` แบบ `tabular-nums` (ขวา)
- **Question Zone:** พื้นผิว `#111C30` ขอบมน `16px` ข้อความขนาด `36px–44px` (ปรับขนาดอัตโนมัติหากโจทย์ยาวมาก) รองรับรูปภาพประกอบจัดวางแบบ Side-by-side เพื่อไม่ให้ดันตัวเลือกตกขอบล่าง
- **Options Grid (2×2 Grid — Round 1 / ปรนัย):** การ์ดตัวเลือก `A`, `B`, `C`, `D` พื้นผิว `#1B2940` พร้อม Badge ตัวอักษรขนาดใหญ่ด้านซ้าย — เมื่อ `ANSWER_REVEALED` ตัวเลือกที่ถูกจะเปลี่ยนขอบและพื้นหลังไฮไลต์สี Success (`#20C997`) และตัวเลือกอื่นลด Opacity ลงเหลือ `0.45`
- **H5 Buzzer Battle Screen (Audience-First — `VERBAL` Mode):**
  - แสดงเนื้อหาโจทย์อย่างชัดเจนด้านบน
  - แสดง **Buzzer Status Banner** ตรงกลางด้านล่างโจทย์ เปลี่ยนสถานะเรียบคมตามจังหวะเกม:
    1. `BUZZER_OPEN`: ป้ายสี Primary Blue (`#3985E8`) **`BUZZER OPEN`** ("เปิดสัญญาณ BUZZER แล้ว!" / หากเปิดซ้ำแสดงเฉพาะ `"เปิดสัญญาณ BUZZER รอบที่ 2"` โดยไม่แสดงรายชื่อทีมที่หมดสิทธิ์ทั้งหมด)
    2. `BUZZER_WINNER`: การ์ดประกาศชื่อ **ทีมที่ได้สิทธิ์ตอบ** ขนาดใหญ่ชัดเจน พร้อมป้ายสถานะ **`WAITING FOR ANSWER`** (รอทีมตอบด้วยวาจาบนเวที)
    3. `JUDGED_CORRECT` / `JUDGED_INCORRECT`: แสดง **ผลการตัดสิน** ชัดเจน — สี Success (**`CORRECT`** `+20 คะแนน`) หรือสี Danger (**`INCORRECT`**) พร้อมอัปเดต **คะแนนที่เกี่ยวข้องของทีมนั้น**
- **Bottom Status Bar (`56px`):** แสดงเฉพาะตัวนับความคืบหน้าสำหรับผู้ชม (เช่น `ส่งคำตอบแล้ว 18 / 20 ทีม` ใน Round 1)
- **เหตุผล:** ลดสัญญาณรบกวนสายตาบนจอโปรเจกเตอร์ ปกป้องความเป็นส่วนตัวของทีมที่อาจติดปัญหาเทคนิค/Anti-Cheat และช่วยให้ผู้ชมโฟกัสที่โจทย์ จังหวะลุ้น Buzzer และผลคะแนนได้อย่างเต็มที่

### 5.4 Player Remote — Mobile First (360px–430px Portrait)
- **Top Compact Header (`52px`):** ชื่อทีม (ซ้าย) + จุดสถานะเชื่อมต่อ `🟢 Online` + หมายเลขข้อ `Q04` (ขวา)
- **Middle Focus Zone:**
  - *Round 1 (Simultaneous — Configurable Display Mode):* แถบเวลาถอยหลังแบบ Linear Progress + ตัวเลขเวลาชัดเจน ตามด้วยตัวเลือกตามโหมดที่ตั้งค่าของรอบ:
    - **`LETTER_ONLY`:** ปุ่มรหัสขนาดใหญ่ `A / B / C / D` จัดวางแบบ 2×2 Grid (`min-height: 84px`, Gap `12px`) เพื่อกดได้แม่นยำขณะอ่านโจทย์และตัวเลือกจากจอโปรเจกเตอร์
    - **`LETTER_AND_TEXT`:** การ์ดตัวเลือกเรียงแนวตั้ง 1 คอลัมน์ แสดง Badge รหัส `A/B/C/D` คู่กับข้อความตัวเลือกที่ตรงกับ `snapshot_options` รองรับการตัดบรรทัดภาษาไทยที่อ่านสบายตา (`min-height: 60px`, Gap `10px`)
    - ทั้งสองโหมดบันทึกคำตอบอ้างอิงเฉพาะ `selected_option_key` (`A/B/C/D`) เหมือนกัน และห้ามแก้ไขหลังกด `CONFIRM`
  - *Round 2 (Buzzer Battle — Confirmed `VERBAL` Only):* **ไม่มีช่องกรอกหรือส่งคำตอบใดๆ** — แสดงสถานะชัดเจนตามลำดับเกม:
    - `BUZZER CLOSED`: หน้าจอสถานะปิด Buzzer (ปุ่มปิดใช้งาน)
    - `BUZZER OPEN`: ปุ่ม `BUZZ` ขนาดใหญ่กลางพื้นที่นิ้วโป้ง (`220px × 220px`) สี Primary Blue ตอบสนองทันทีเมื่อแตะ
    - `YOU WON` (เฉพาะทีมชนะ): หน้าจอไฮไลต์สี Success/Primary ชัดเจน แจ้งให้ตอบด้วยวาจาบนเวที
    - `NOT SELECTED` (ทีมอื่นที่กดไม่ทัน): หน้าจอสถานะสงบ แสดงชื่อทีมที่ได้สิทธิ์ตอบและรอผลการตัดสิน
    - `INCORRECT / ELIMINATED` (ทีมที่ตอบผิด): แจ้งหมดสิทธิ์กด Buzzer ในข้อนี้ ปิดปุ่ม BUZZ ถาวรเฉพาะข้อนี้
- **Bottom Sticky Action Area (Round 1):** ปุ่ม `ยืนยันคำตอบ (CONFIRM)` สูง `56px` วางอยู่ในระยะนิ้วโป้งด้านล่าง พร้อมข้อความย้ำเมื่อเลือกแล้ว เช่น `"ยืนยันคำตอบข้อ B"` เพื่อป้องกันการกดส่งผิดตัวเลือก
- **เหตุผล:** ลดความผิดพลาดจากอาการมือสั่นหรือแตะพลาดระหว่างจับเวลา แยกการ "เลือก (Select)" ออกจาก "ยืนยัน (Confirm)" ใน Round 1 และทำให้ Round 2 เรียบง่ายตอบสนองไวที่สุดโดยไม่มีอินพุตที่ไม่จำเป็น

### 5.5 Leaderboard Design — Projector & Admin/Referee Results (H7, H8, A16)
ออกแบบ Leaderboard ให้มีความสง่างามระดับงานแข่งขันวิชาการ อ่านชัดจากระยะไกล และ **หลีกเลี่ยง Animation ที่ฟุ่มเฟือย**:

1. **Top 3 Presentation (ส่วนบนของ H7 / H8):**
   - แสดงเป็นการ์ด 3 ใบแนวนอนสมมาตร (**Structured Top-3 Showcase Cards**) บนพื้นผิว `#111C30` / `#1B2940`:
     - **อันดับ 1** (อยู่ตรงกลางในโหมด Finished H8 หรือด้านซ้ายเด่นในโหมดตาราง H7): ขอบบน `3px` สี Warning/Gold-Amber (`#F5B942`), Badge `#1`, ชื่อทีม + สถาบัน, คะแนนรวมขนาด `40px–48px` (`tabular-nums`) และคะแนนย่อยแต่ละรอบ
     - **อันดับ 2 และ 3**: ขอบบน `2px` สี Primary/Secondary (`#94A3B8` / `#3985E8`), สัดส่วนรองลงมาอย่างสมดุล ไม่ใช้ภาพกราฟิก 3D ฉูดฉาดหรือสีนีออน
2. **Full Ranking Table (ส่วนล่างของ H7 และหน้า A16):**
   - คอลัมน์มาตรฐานเรียงชัดเจน: `อันดับ (#)` | `การเปลี่ยนแปลง (Δ)` | `ชื่อทีม / สถาบัน` | `คะแนนรอบ 1 (R1)` | `คะแนนรอบ 2 (R2)` *(ไดนามิกตามจำนวนรอบจริง)* | **`คะแนนรวม (Total)`**
   - **Rank Change Indicators:** แสดงเฉพาะเมื่ออันดับเปลี่ยนจากรอบ/ข้อก่อนหน้า ด้วยสัญลักษณ์ขนาดกะทัดรัด:
     - อันดับขึ้น: `▲ +2` สี Success (`#20C997`)
     - อันดับลง: `▼ -1` สี Danger (`#EF5350`)
     - คงที่: `—` สี Secondary (`#94A3B8`)
   - **View Switch (ควบคุมโดยกรรมการใน R2):** สลับแสดงได้ระหว่าง **"คะแนนรวมทุกรอบ (Overall)"** และ **"คะแนนเฉพาะรอบนี้ (Current Round)"**
3. **Projector Ergonomics & Auto-Pagination:**
   - ความสูงแต่ละแถวไม่ต่ำกว่า `56px` ฟอนต์ชื่อทีม `24px–28px` ฟอนต์ตัวเลข `28px–32px` (`tabular-nums`)
   - หากมีทีมมากกว่า 8–10 ทีมบนโปรเจกเตอร์ ใช้ **Clean Page Stepping** (สลับหน้า 1/2, 2/2 ทุก 6–8 วินาที หรือกรรมการกดเลื่อนหน้าเอง) แทนการบีบขนาดตัวอักษรจนท้ายห้องมองไม่เห็น
4. **Minimal Motion Guardrail:**
   - ใช้เฉพาะ Smooth Opacity/Position Transition ระยะสั้น (`200–300ms ease-out`) เมื่ออัปเดตคะแนนหรือสลับหน้า
   - **ห้ามใช้** Confetti หนักๆ, เอฟเฟกต์กะพริบต่อเนื่อง (Blinking/Pulsing Loops), หรือตัวเลขวิ่งหมุนนานเกินไปที่ชะลอจังหวะการแข่งขัน และรองรับ `prefers-reduced-motion` เสมอ
- **เหตุผล:** ผู้ชมและกรรมการต้องการเปรียบเทียบคะแนนรวม คะแนนแยกตามรอบ และการขยับอันดับได้ทันทีภายในไม่กี่วินาที โดยไม่ถูกรบกวนด้วย Animation ที่ช้าหรือรกสายตา

---

## 6. Design System: DARK COMPETITION — BALANCED UI

### 6.1 Color Tokens (Semantic Color System)

| Token Name | Hex Value | การใช้งานเฉพาะทาง (Strict Semantic Usage) |
|---|---|---|
| `--bg-canvas` | `#0B1120` | พื้นหลังหลักของแอปพลิเคชันและจอโปรเจกเตอร์ (Deep Dark Navy) |
| `--bg-surface` | `#111C30` | พื้นผิว Card, Sidebar, Table Container, Question Panel |
| `--bg-elevated` | `#1B2940` | พื้นผิว Modal, Dropdown, Option Card, Hover State ของ Surface |
| `--border-subtle` | `#24344D` *(derived from `#1B2940`)* | เส้นขอบบาง `1px` แยกส่วนประกอบอย่างนุ่มนวล |
| `--border-strong` | `#334869` | เส้นขอบเมื่อ Hover / Focus หรือตารางสำคัญ |
| `--text-primary` | `#F8FAFC` | ข้อความหลัก, โจทย์, ตัวเลขสำคัญ (Contrast > 15:1 บน `#0B1120`) |
| `--text-secondary` | `#94A3B8` | ข้อความรอง, Label, Metadata, Timestamp (Contrast > 6.5:1 บน `#0B1120`) |
| `--text-muted` | `#64748B` | ข้อความ Disabled หรือ Placeholder |
| `--accent-primary` | `#3985E8` | ปุ่ม Action หลัก, Active Navigation, ตัวเลือกที่ถูกเลือก, ปุ่ม BUZZ |
| `--accent-primary-hover` | `#2B74D6` | Hover State ของปุ่มหลัก |
| `--accent-purple` | `#8B7CF6` | ป้ายกำกับรอบ Buzzer Battle, คะแนน Bonus, Role Badge พิเศษ |
| `--status-success` | `#20C997` | คำตอบถูก, เฉลย, ส่งคำตอบสำเร็จ, สถานะ Online / Connected |
| `--status-warning` | `#F5B942` | เวลาใกล้หมด (≤ 10 วิ), Anti-Cheat Strike 1, Reconnecting, Paused |
| `--status-danger` | `#EF5350` | คำตอบผิด, เวลาวิกฤต (≤ 5 วิ), Team Locked, Destructive Actions |

> **ข้อห้ามเชิงสี (Visual Guardrails):** ห้ามใช้ Background Gradient ฉูดฉาด, ห้ามใช้ Neon Box-shadow เรืองแสงเกินจำเป็น, ห้ามใช้ Glassmorphism (`backdrop-blur`) กับทุกการ์ด (อนุญาตเฉพาะ Modal Backdrop เพื่อคงความคมชัดและความลื่นไหลบนมือถือสเปกต่ำ)

### 6.2 Typography System
- **Font Family Stack:**
  - Thai + UI Sans: `'IBM Plex Sans Thai', 'Inter', sans-serif` (หรือเลือก `'Sarabun'` เป็นทางเลือกสำหรับเอกสาร/รายงานพิมพ์)
  - Numeric Display (Timers / Scores / Codes): `'Inter', 'IBM Plex Sans Thai', sans-serif` + `font-variant-numeric: tabular-nums`
- **Type Scale แยกตามบริบทอุปกรณ์:**

| Role | Admin / Referee (Desktop) | Player Remote (Mobile) | Host Display (1080p Projector) |
|---|---|---|---|
| **Display / Hero** | `28px / 700` | `28px / 700` | `56px–72px / 700` (Timer / Winner) |
| **Page / Question Title** | `20px / 600` | `20px / 600` | `36px–44px / 600` (LH `1.45`) |
| **Section / Option Text** | `16px / 600` | `18px / 600` | `28px–34px / 500` (LH `1.45`) |
| **Body Copy** | `14px / 400` (LH `1.6`) | `15px / 400` (LH `1.55`) | `22px / 400` |
| **Label / Metadata** | `12px / 500` | `13px / 500` | `18px / 500` |

### 6.3 Spacing, Radius, Elevation & Motion
- **Spacing Scale:** ระบบ 4px Base Grid (`4, 8, 12, 16, 24, 32, 48, 64px`)
- **Border Radius:** Input/Button `8px`, Card `12px`, Modal/Projector Panel `16px`, Pill/Badge `9999px`
- **Shadow (Soft Shadow เฉพาะชั้นที่ลอยตัว):** `0 8px 24px rgba(2, 6, 23, 0.45)` สำหรับ Modal/Popover ส่วน Card บนพื้นหลังใช้การต่างระดับสี Surface + Border `1px` แทนการใช้เงาหนัก
- **Minimal Purposeful Motion:**
  - Transition เร็วและคม (`150ms–200ms ease-out`)
  - อนุญาต Animation เฉพาะจุดที่สื่อสารสถานะสำคัญ: Timer Progress Bar, Buzzer Winner Reveal, Leaderboard Rank Shift, Reconnecting Indicator
  - รองรับ `prefers-reduced-motion`

---

## 7. Component Library Plan (แผนสถาปัตยกรรม Component)

แบ่ง Component ออกเป็น 3 ระดับชัดเจน เพื่อให้บำรุงรักษาง่ายและ **ห้ามนำ Business Logic ไปผูกใน UI Component**:

### Tier 1: Core UI Primitives (`packages/ui/primitives`)
พัฒนาบน Radix UI + Tailwind Tokens ของ QUIZ ARENA:
- `Button` (variants: `primary`, `secondary`, `ghost`, `success`, `danger`, `warning`; รองรับ `isLoading`)
- `SurfaceCard` (ระดับ `default` `#111C30`, `elevated` `#1B2940`; จำกัดการซ้อนไม่เกิน 2 ชั้น)
- `StatusBadge` (Online, Offline, Locked, Submitted, Live, Paused, Draft)
- `DataTable` (Sorting, Filtering, Pagination, Empty/Loading Skeleton State)
- `Modal` & `SlideOverDrawer` (Focus trap + Confirm pattern)
- `FormControls` (`Input`, `Textarea`, `Select`, `Switch`, `NumberStepper`, `CodePinInput`)
- `FeedbackStates` (`EmptyState`, `ErrorBanner`, `LoadingSkeleton`, `Toast`)

### Tier 2: Shared Competition Domain Components (`packages/ui/competition`)
- `MathContentRenderer` — เรนเดอร์ข้อความผสมสมการ **LaTeX (KaTeX)** อย่างปลอดภัยทั้งแบบ Inline (`$...$`) และ Display (`$$...$$`) พร้อมรองรับขนาดฟอนต์โปรเจกเตอร์และมือถือโดยไม่ล้นกรอบ
- `LanguageSwitcher` — ปุ่มสลับภาษา UI **TH / EN** แบบกะทัดรัด (มีใน Admin, Referee, Player และตั้งค่าภาษาแสดงผลของ Host Display ได้)
- `ServerCountdownTimer` — รับ `timerEndsAt` + `clockOffset` แสดงผลตัวเลข `tabular-nums` + Progress Bar + สีเตือน 3 ระดับ (ใช้ร่วมกันทั้ง Host, Referee, Player โดยปรับขนาดผ่าน Props)
- `QuestionStageCard` — แสดงโจทย์ รูปภาพ และตัวเลือก รองรับโหมด `preview`, `live`, `revealed`
- `LeaderboardTable` — ตารางคะแนนพร้อม Rank Delta และไฮไลต์ Top 3
- `TeamStatusChip` — แสดงชื่อทีม, สถานะ Online/Offline, Strike Badge, Lock State
- `AuditReasonDialog` — Modal บังคับกรอกเหตุผลที่ใช้ซ้ำได้ทั้งกรณีปรับคะแนนและปลดล็อกทีม

### Tier 3: Surface-Specific Composite Views (`apps/web/src/features/*`)
- `features/admin/*` — Wizard, Question Editor with Live Preview, Round & Scoring Configurator, Reports
- `features/referee/*` — Live Control Deck, Buzzer Arbiter Panel, Team Monitor
- `features/host/*` — Projector Layout Shell & 8 State Views
- `features/player/*` — Mobile Shell, Thumb-Zone Option Selector, Giant Buzzer Button, Anti-cheat Listener Hook
