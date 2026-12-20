# 01 — Project Discovery: QUIZ ARENA

> **เอกสารฉบับที่ 1 จาก 6** | สถานะ: อัปเดตตาม Pre-Build Gate Decisions (Revision Round 3)  
> **ขอบเขต:** วิเคราะห์เป้าหมายโครงการ, บทบาทผู้ใช้งาน, กติกาและ Workflow การแข่งขัน, ข้อกำหนดความยืดหยุ่น, นโยบายความปลอดภัย และประเด็นที่พบความคลุมเครือ

---

## 1. ภาพรวมโครงการและเป้าหมาย (Project Vision & Objectives)

**QUIZ ARENA** คือแพลตฟอร์มบริหารจัดการการแข่งขันตอบปัญหาทางวิชาการแบบ Real-time บนเว็บ (Web-based Academic Competition Management System) ที่ออกแบบมาเพื่อใช้งานจริงบนเวทีการแข่งขันระหว่างทีม โดยมีกรรมการควบคุมจังหวะการแข่งขัน และฉายภาพขึ้นจอโปรเจกเตอร์สำหรับผู้ชมและผู้เข้าแข่งขัน

### เป้าหมายหลักของผลิตภัณฑ์
1. **ความแม่นยำและยุติธรรมระดับสนามแข่งจริง (Server-Authoritative Fairness):** ใช้เวลาและสถานะจาก Server เป็นแหล่งอ้างอิงเดียว (Single Source of Truth) เพื่อตัดปัญหาความคลาดเคลื่อนของนาฬิกาอุปกรณ์ผู้เล่น การส่งคำตอบเกินเวลา และการกด Buzzer ซ้ำซ้อน
2. **ความยืดหยุ่นของกติกา (Rule-Agnostic Configuration):** ไม่ผูกมัดจำนวนรอบ รูปแบบคำถาม เวลา หรือคะแนนแบบตายตัว Admin สามารถปรับกติกาให้เหมาะกับงานแข่งขันวิชาการแต่ละรายการได้เอง
3. **ความชัดเจนแยกตามบริบทการใช้งาน (Role-Specific Interfaces):** แยกหน้าจอการทำงานตามสภาพแวดล้อมจริง — Desktop สำหรับการจัดการและควบคุม (Admin & Referee), จอขนาดใหญ่/โปรเจกเตอร์สำหรับผู้ชม (Host Display), และมือถือสำหรับผู้เข้าแข่งขัน (Player Remote)
4. **ความทนทานต่อสถานการณ์หน้างาน (Stage-Grade Resilience):** รองรับปัญหาอินเทอร์เน็ตหลุด การรีเฟรชหน้าเว็บ การสลับแท็บ และการกู้คืนสถานะการแข่งขันได้ทันทีโดยไม่สูญเสียข้อมูลคะแนนหรือประวัติการแข่งขัน
5. **ความโปร่งใสตรวจสอบย้อนหลังได้ (Full Auditability):** ทุกคำถามที่ใช้แข่งต้องถูกสร้าง Snapshot ถาวร และทุกการปรับคะแนนหรือปลดล็อกทีมต้องระบุเหตุผลและบันทึกใน Audit Log

---

## 2. สรุปขอบเขตระบบและส่วนประกอบหลัก (System Pillars)

แม้ในภาพรวมจะแบ่งระบบออกเป็น 3 ส่วนใช้งานหลัก แต่ในเชิงปฏิบัติการหน้างาน **Host Screen** และ **Referee Control** มีผู้ใช้งานและหน้าจอแสดงผลคนละบริบทอย่างเด็ดขาด (ดูประเด็นยืนยันในข้อ 8) จึงแบ่งอินเทอร์เฟซออกเป็น **4 Surface** ภายใต้ระบบเดียว:

| Surface | ผู้ใช้งานหลัก | อุปกรณ์เป้าหมาย | หน้าที่หลัก |
|---|---|---|---|
| **1. Admin Dashboard** | Super Admin, Admin | Desktop / Laptop | เตรียมการแข่งขัน: สร้าง Event, ตั้งค่ารอบ/คะแนน/เวลา, จัดการ Question Bank & Set, จัดการทีม/กรรมการ, ดูรายงานและ Audit Logs |
| **2. Referee Control Center** | Referee (และ Admin ที่มีสิทธิ์คุมแข่ง) | Responsive Workspace (Desktop 3-col / Tablet 2-col หรือ Collapsible / Mobile Single-col) | ควบคุมการแข่งขันสด: เปิดข้อ, เริ่ม/หยุดจับเวลา, เปิด/ปิด/เปิดซ้ำ Buzzer, ตรวจคำตอบและตัดสิน `CORRECT`/`INCORRECT`, ปรับคะแนน, จัดการล็อกทีม, Pause/Resume |
| **3. Host Display (Projector)** | ผู้ชม + ผู้เข้าแข่งขันในห้อง | Projector / TV (16:9, 1080p/4K) | แสดงผลเฉพาะสิ่งที่ผู้ชมเห็นได้: รอเริ่มแข่ง, แนะนำรอบ, โจทย์และตัวเลือก, นาฬิกา, ผู้ชนะ Buzzer, เฉลย, ตารางคะแนน (**ห้ามมีปุ่มควบคุมหรือเมนู Admin**) |
| **4. Player Remote** | ผู้เข้าแข่งขัน (1 เครื่อง / 1 ทีม) | Smartphone (Mobile Web) | เข้าร่วมด้วยรหัส/QR, ยืนยันทีม, ส่งคำตอบ A/B/C/D (พร้อม Confirm), กดปุ่ม BUZZ, ดูสถานะการส่งคำตอบ/สถานะทีม |

---

## 3. บทบาทผู้ใช้งานและสิทธิ์การเข้าถึง (Roles & RBAC Matrix)

ระบบรองรับ 4 บทบาทหลัก โดยบุคคลเดียวกันสามารถถือทั้งสิทธิ์ **Admin** และ **Referee** ได้ แต่ระบบต้องแยก Permission ออกจากกันชัดเจนเพื่อรองรับการควบคุมสิทธิ์และ Audit Trail

| ความสามารถ / Permission | Super Admin | Admin | Referee | Player (Team Session) |
|---|:---:|:---:|:---:|:---:|
| จัดการระบบส่วนกลาง (Global Settings) | ✅ | ❌ | ❌ | ❌ |
| จัดการบัญชี Admin / Role & Permission | ✅ | ❌ | ❌ | ❌ |
| สร้าง/แก้ไข Event และ Competition | ✅ | ✅ | ❌ | ❌ |
| ตั้งค่ารอบ (Round), คะแนน (Score), เวลา (Time) และรูปแบบตัวเลือกมือถือ Round 1 | ✅ | ✅ | ❌ *(Confirmed Q5.5: เฉพาะ Admin)* | ❌ |
| จัดการ Question Bank / Question Set / สุ่มข้อสอบ | ✅ | ✅ | ❌ | ❌ |
| จัดการรายชื่อทีมและรหัสเข้าร่วม | ✅ | ✅ | 👁️ (ดูสถานะ) | ❌ |
| มอบหมายกรรมการเข้าคุมการแข่งขัน | ✅ | ✅ | ❌ | ❌ |
| เปิดหน้าจอ Host Display (Projector Mode) | ✅ | ✅ | ✅ | ❌ |
| ควบคุมการแข่งขันสด (เปิดข้อ, จับเวลา, Buzzer, เฉลย) | ✅* | ❌ (เว้นแต่มีสิทธิ์ Referee) | ✅ | ❌ |
| ตรวจคำตอบและตัดสินถูก/ผิด (Round 2) | ✅* | ❌ (เว้นแต่มีสิทธิ์ Referee) | ✅ | ❌ |
| ปรับคะแนนด้วยตนเองพร้อมระบุเหตุผล | ✅ | ✅ | ⚙️ (ตามสิทธิ์ที่ได้รับ) | ❌ |
| ล็อก / ปลดล็อกทีมพร้อมระบุเหตุผล | ✅ | ✅ | ✅ | ❌ |
| ดูรายงานผลคะแนน และ Audit Logs | ✅ | ✅ | 👁️ (เฉพาะรายการที่คุม) | ❌ |
| เข้าร่วมทีม / ส่งคำตอบ / กด Buzzer | ❌ | ❌ | ❌ | ✅ |

> *หมายเหตุ:* Super Admin สามารถเข้าถึงได้ทุกส่วนในกรณีฉุกเฉิน แต่แนะนำให้แยกบัญชีปฏิบัติการ (Operational Account) ออกจาก Super Admin เพื่อความชัดเจนใน Audit Log และทุก Action จะบันทึก `actor_user_id` และ `actor_role` เสมอ

---

## 4. การวิเคราะห์ Workflow รูปแบบการแข่งขัน (Competition Formats)

### 4.1 Round 1: Simultaneous Quiz (ตอบพร้อมกันทุกทีม)

รูปแบบนี้เน้นความชัดเจนของจังหวะ **“แสดงโจทย์” แยกจาก “เริ่มจับเวลา”** เพื่อให้กรรมการอ่านโจทย์และตัวเลือกให้จบก่อนเปิดรับคำตอบ

```mermaid
stateDiagram-v2
    [*] --> WAITING: กรรมการเลือก/เตรียมข้อสอบ
    WAITING --> QUESTION_DISPLAYED: แสดงโจทย์บน Host (ยังไม่เปิดรับคำตอบ)
    QUESTION_DISPLAYED --> TIMER_RUNNING: กรรมการกด START TIMER (Server ตั้ง timer_ends_at)
    TIMER_RUNNING --> TIMER_FINISHED: หมดเวลาตาม Server Clock (ปิดรับคำตอบทันที)
    TIMER_RUNNING --> TIMER_RUNNING: Pause / Resume (Flag is_paused เก็บ timer_remaining_ms)
    TIMER_FINISHED --> ANSWER_REVEALED: กรรมการกด REVEAL ANSWER (คำนวณคะแนน & เขียน score_ledger)
    ANSWER_REVEALED --> QUESTION_DISPLAYED: กรรมการกด NEXT QUESTION (ข้อถัดไป)
    ANSWER_REVEALED --> LEADERBOARD: กรรมการเปิดดูตารางคะแนน
    LEADERBOARD --> QUESTION_DISPLAYED: ดำเนินข้อถัดไป
    ANSWER_REVEALED --> FINISHED: จบข้อสุดท้ายของการแข่งขัน
```

**ข้อกำหนดเชิงธุรกิจที่ต้องบังคับใช้โดย Server:**
1. **Two-Step Question Reveal:** ในสถานะ `QUESTION_DISPLAYED` มือถือผู้เล่นต้องอยู่ในสถานะพร้อมรอ (ยังไม่ให้กดส่งคำตอบ) จนกว่าจะได้รับ Event `timer:started`
2. **Server-Authoritative Deadline:** Server คำนวณ `timer_ends_at = server_now + duration_ms` คำสั่ง `player:submit_answer` ที่มาถึง Server หลัง `timer_ends_at` ต้องถูกปฏิเสธทันที (`409 / TIMER_EXPIRED`)
3. **Explicit Confirm & Immutability:** ผู้เล่นเลือกตัวเลือก (เช่น A/B/C/D) แล้วต้องกดปุ่ม **CONFIRM** เพื่อยืนยัน เมื่อ Server บันทึกแล้วห้ามแก้ไขและต้องป้องกันการส่งซ้ำ (Idempotency + Unique Constraint `(competition_question_id, team_id)`)
4. **Configurable Mobile Option Display (Confirmed — Q1.2):** รอบ 1 รองรับการตั้งค่ารูปแบบการแสดงตัวเลือกบน Player Remote ได้ 2 รูปแบบระดับรอบ คือ **`LETTER_ONLY`** (แสดงเฉพาะ `A / B / C / D`) และ **`LETTER_AND_TEXT`** (แสดงรหัสตัวเลือกพร้อมข้อความ) โดยไม่เปลี่ยนโครงสร้างการบันทึกคำตอบที่อ้างอิงรหัสตัวเลือก (`selected_option_key`), ไม่เพิ่มการตั้งค่ารายข้อโดยอัตโนมัติ, และหากมีการแก้ไขหลังการแข่งขันเริ่มแล้วต้องป้องกันไม่ให้กระทบคำถามที่กำลังดำเนินอยู่ — **ห้ามส่งเฉลย (`snapshot_correct_key`) ไปยัง Client ของ Player หรือ Host ก่อนสถานะ `ANSWER_REVEALED`**
5. **Unanswered Recording:** เมื่อหมดเวลา ทีมที่ยังไม่ได้ส่งคำตอบจะถูกบันทึกสถานะเป็น `UNANSWERED` เพื่อคำนวณคะแนนตามกติกาของรอบหรือข้อนั้น

---

### 4.2 Round 2: Buzzer Battle (กดปุ่มแย่งสิทธิ์ตอบ — Confirmed Mode: `VERBAL` Only)

รูปแบบนี้เน้นความเที่ยงตรงระดับมิลลิวินาทีในการรับสัญญาณจาก Server และการจัดการวงจรการเปิด Buzzer ซ้ำ (Reopen Cycle) เมื่อมีทีมตอบผิด โดย **ผู้เข้าแข่งขันตอบด้วยวาจาเท่านั้น (`VERBAL`)** ไม่มีช่องกรอกหรือส่งคำตอบผ่านมือถือ และระบบใช้ Canonical Phase ตรงกับ `competition_live_states.phase` ดังนี้:

```mermaid
stateDiagram-v2
    [*] --> QUESTION_DISPLAYED: กรรมการเปิดโจทย์และอ่านคำถามบน Host (Buzzer ยังปิดอยู่)
    QUESTION_DISPLAYED --> BUZZER_OPEN: กรรมการกด OPEN BUZZER (สร้าง buzzer_cycles #N)
    BUZZER_OPEN --> BUZZER_WINNER: Server รับ player:buzz แรกจากทีมที่มีสิทธิ์ -> ล็อกผู้ชนะ (Host แสดง WAITING FOR ANSWER)
    BUZZER_OPEN --> BUZZER_CLOSED: กรรมการกด CLOSE BUZZER (ไม่มีผู้กด/จบเวลา)
    BUZZER_WINNER --> ANSWER_REVEALED: ทีมตอบด้วยวาจา -> กรรมการตัดสิน CORRECT (JUDGED_CORRECT) -> บันทึกคะแนน & ปิดข้อ
    BUZZER_WINNER --> BUZZER_CLOSED: ทีมตอบด้วยวาจา -> กรรมการตัดสิน INCORRECT (JUDGED_INCORRECT) -> ตัดสิทธิ์ทีมในข้อนี้
    BUZZER_CLOSED --> BUZZER_OPEN: กรรมการกด REOPEN BUZZER (สร้าง buzzer_cycles #N+1 สำหรับทีมที่เหลือ)
    BUZZER_CLOSED --> ANSWER_REVEALED: ไม่มีทีมเหลือ หรือ กรรมการกดเฉลยและจบข้อ
    ANSWER_REVEALED --> QUESTION_DISPLAYED: กรรมการกด NEXT QUESTION
    ANSWER_REVEALED --> LEADERBOARD: กรรมการเปิดดูตารางคะแนน
    ANSWER_REVEALED --> FINISHED: จบการแข่งขัน
```

**ข้อกำหนดเชิงธุรกิจที่ต้องบังคับใช้โดย Server:**
1. **Server Receipt Ordering & Atomic Winner Lock:** การตัดสินผู้ชนะใช้ลำดับที่ Server ประมวลผลสำเร็จเป็นรายแรก (Atomic Lock บน Server Memory/Redis + บันทึกลง Database ทันที) ไม่ใช้ Timestamp จากเครื่องผู้เล่น
2. **Single Winner per Buzzer Cycle:** ป้องกัน Race Condition ที่สองทีมกดพร้อมกันแล้วระบบประกาศผู้ชนะมากกว่าหนึ่งทีม
3. **Verbal Answer & Referee Judgment (Confirmed — Q2.1):**
   - ทีมที่ได้สิทธิ์ตอบด้วยวาจาบนเวที **ไม่มีช่องกรอกหรือส่งคำตอบบน Player Remote ใน Round 2**
   - Host Display แสดงทีมที่ได้สิทธิ์ตอบพร้อมสถานะ **`WAITING FOR ANSWER`** และแสดงผลการตัดสินเมื่อกรรมการกดตัดสิน
   - กรรมการกดตัดสิน **`CORRECT`** หรือ **`INCORRECT`** บน Referee Control โดย Server บังคับป้องกันการกดตัดสินซ้ำและการบันทึกผลซ้ำ (Idempotent Guard)
   - ทุกการตัดสินต้องบันทึกครบถ้วน: **Referee (`judged_by`), Timestamp (`judged_at`), Team (`winner_team_id`), Question (`competition_question_id`), Buzzer Cycle (`cycle_id` & `cycle_number`), ผลการตัดสิน (`CORRECT`/`INCORRECT`), เหตุผล (ถ้ามี) และ Score Transaction (`score_ledger`)**
4. **Disqualification per Question (Not per Round):** ทีมที่ถูกตัดสิน `INCORRECT` ในข้อหนึ่งจะถูกเพิ่มเข้า `eliminated_team_ids` ของ **ข้อนั้นเท่านั้น** (แสดงรายชื่อทีมที่หมดสิทธิ์เฉพาะบน Referee Control ไม่ต้องแสดงรายละเอียดทั้งหมดบน Host Display) และไม่สามารถกด Buzzer ซ้ำได้เมื่อกรรมการกด `REOPEN BUZZER` แต่จะกลับมามีสิทธิ์ตามปกติในข้อถัดไป
5. **Full Cycle History:** ระบบต้องบันทึกประวัติ `buzzer_cycles` ทุกครั้งที่เปิด (`OPEN` / `WON` / `JUDGED_CORRECT` / `JUDGED_INCORRECT` / `CLOSED`) และ `buzzer_attempts` ครบถ้วน
6. **Manual Override:** กรรมการสามารถกด `CLOSE BUZZER` เพื่อปิดรับการกดได้ทุกเมื่อ

---

## 5. ความยืดหยุ่นในการตั้งค่าการแข่งขัน (Flexible Configuration Scope)

ระบบออกแบบให้รองรับการปรับแต่งได้ใน 5 มิติหลัก โดยแยก **“คลังข้อสอบต้นฉบับ (Question Bank)”** ออกจาก **“ข้อสอบที่ใช้แข่งจริง (Competition Question Snapshot)”**

| มิติการตั้งค่า | ความสามารถที่ต้องรองรับ | กลไกป้องกันข้อมูลเพี้ยน |
|---|---|---|
| **3.1 Round Configuration** | เพิ่ม/ลบ/เรียงลำดับรอบ, ตั้งชื่อรอบ, เลือกรูปแบบ (`SIMULTANEOUS_QUIZ`, `BUZZER_BATTLE`, และขยายเพิ่มในอนาคตแบบ Strategy/Enum) | ล็อกการเปลี่ยนโครงสร้างรอบเมื่อการแข่งขันเริ่มแล้ว (`LIVE` / `FINISHED`) |
| **3.2 Question Configuration** | กำหนดจำนวนข้อต่อรอบ, เลือกเองทีละข้อ, เลือกจาก Question Set, สุ่มจาก Question Bank (กรองตามหมวดวิชา / ระดับความยาก / จำนวนข้อ), จัดลำดับข้อใหม่, Preview ตรวจสอบก่อนแข่ง | เมื่อผูกข้อสอบเข้าสู่รอบการแข่งขัน ระบบจะสร้าง **Snapshot** ของเนื้อหาโจทย์ ตัวเลือก สื่อประกอบ และเฉลยเก็บแยกไว้ หากแก้ไขข้อสอบใน Bank ภายหลังจะไม่กระทบประวัติการแข่ง |
| **3.3 Scoring Configuration** | กำหนดคะแนนถูก (`correct_points`), คะแนนผิด (`wrong_points`), คะแนนไม่ตอบ (`unanswered_points`), คะแนนพิเศษ/Bonus (`bonus_points`), ตั้งค่าระดับรอบ และ Override รายข้อได้, คำนวณคะแนนอัตโนมัติ, กรรมการปรับคะแนน Manual ได้พร้อมเหตุผล | ใช้หลักการ **Append-Only Score Ledger** (บันทึกเป็นรายการบวก/ลบคะแนนทุกครั้ง) ทำให้ตรวจสอบย้อนหลังและคำนวณยอดรวมใหม่ได้ 100% |
| **3.4 Time Configuration** | กำหนดเวลาระดับรอบ (`default_time_limit_sec`) และเลือก Override รายข้อ (`time_limit_sec`) ได้ ใช้ Server เป็นแหล่งเวลา | Server ส่ง `server_time` + `timer_ends_at` เพื่อชดเชย Clock Skew บนเครื่อง Client |
| **3.5 Ranking Configuration** | คะแนนรวมทุกรอบ, คะแนนแยกตามรอบ, รองรับการตั้งค่าเกณฑ์ Tie-Breaker (รอการยืนยันเกณฑ์จากเจ้าของโครงการในเอกสาร 06) และอัปเดตอันดับแบบ Real-time | คำนวณและ Broadcast ผ่าน `leaderboard:updated` ทุกครั้งที่คะแนนเปลี่ยน |

---

## 6. นโยบาย Anti-Cheat, Connectivity, Session Management และการกู้คืนระบบ

### 6.1 การแยกหมวดหมู่เหตุการณ์อย่างชัดเจน (Event Taxonomy)

เพื่อป้องกันความสับสนระหว่างปัญหาเครือข่ายหน้างานกับพฤติกรรมที่อาจผิดกติกา ระบบแยกเหตุการณ์ออกเป็น **3 หมวดหมู่เด็ดขาด** (ไม่นำมารวมกัน):

| หมวดหมู่เหตุการณ์ | ตารางจัดเก็บ | ประเภทเหตุการณ์ (Event Types) | ผลต่อ Strike Policy |
|---|---|---|---|
| **1. Anti-Cheat Events** | `anti_cheat_events` | `TAB_HIDDEN` (`visibilitychange`), `PAGE_HIDE` (`pagehide`), `WINDOW_BLUR` (ออกจากโฟกัสหน้าจอ) | **นับ Strike ตามนโยบาย:** ครั้งที่ 1 Warning → ครั้งที่ 2 Lock Team ชั่วคราว |
| **2. Connectivity Events** | `connectivity_events` | `SOCKET_DISCONNECTED`, `SOCKET_RECONNECTED`, `HOST_DISCONNECTED`, `HOST_RECONNECTED`, `HEARTBEAT_TIMEOUT` | **ไม่นับเป็น Strike โดยอัตโนมัติ** (บันทึก Log และแสดงสถานะบนหน้าจอกรรมการเท่านั้น เว้นแต่เจ้าของโครงการจะยืนยันนโยบายเพิ่มใน Q4.3) |
| **3. Session Events** | `session_events` | `SESSION_CREATED`, `SESSION_RESUMED`, `DUPLICATE_SESSION_ATTEMPT`, `SESSION_REVOKED`, `DEVICE_SWITCHED` | บันทึก Audit/Session Log และแจ้งเตือนกรรมการทันทีเมื่อเกิด `DUPLICATE_SESSION_ATTEMPT` (จัดการตามนโยบายที่เจ้าของโครงการยืนยันใน Q4.2) |

### 6.2 Anti-Cheat Escalation & Transparency Policy
- **ครั้งที่ 1 (Strike 1):** แสดงคำเตือน (`Warning`) บนหน้าจอผู้เล่น + แจ้งเตือนบนหน้าจอกรรมการ + บันทึกเหตุการณ์ใน `anti_cheat_events`
- **ครั้งที่ 2 (Strike 2):** ระบบทำการ **Lock Team ชั่วคราว** (`team:locked`) เพื่อระงับการส่งคำตอบ/กด Buzzer
- **การปลดล็อก:** Admin หรือ Referee ที่มีสิทธิ์สามารถปลดล็อก (`team:unlocked`) โดย **บังคับระบุเหตุผล** และบันทึกใน `audit_logs`
- **ข้อกำหนดสำคัญ:** การล็อกทีม **ไม่ใช่** การตัดสิทธิ์หรือหักคะแนนอัตโนมัติ และ **การหลุดการเชื่อมต่ออินเทอร์เน็ตตามปกติจะไม่ถูกลงโทษหรือนับ Strike อัตโนมัติ**
- **ความโปร่งใสของข้อจำกัดทางเทคนิค (Browser Detection Limitations):**
  - Web Browser **ไม่สามารถ** ตรวจจับการโกงได้ 100% (เช่น การใช้อุปกรณ์เครื่องที่สอง, การสื่อสารด้วยเสียง, หรือ Split-Screen/Picture-in-Picture ในบาง OS ที่ไม่ยิง `visibilitychange`)
  - Web Browser **ไม่สามารถ** ระบุชื่อแอปพลิเคชันหรือเนื้อหาในแท็บอื่นที่ผู้เล่นเปิดอยู่ได้
  - การแจ้งเตือนจากระบบปฏิบัติการ (เช่น สายเรียกเข้า, แบตเตอรี่ต่ำ, System Notification Overlay) อาจทำให้เกิด `blur` หรือ `visibilitychange` โดยไม่ได้เจตนาได้
  - ระบบจึงออกแบบและสื่อสารอย่างตรงไปตรงมาว่าเป็น **“สัญญาณช่วยเฝ้าระวัง (Monitoring Aid)”** เพื่อประกอบการพิจารณาของกรรมการในห้องแข่งขัน ไม่ใช่ระบบตัดสินโทษอัตโนมัติ

### 6.3 Internet Disconnection & State Recovery
- **Player หลุดการเชื่อมต่อ:** บันทึกใน `connectivity_events`, แสดงหน้าจอ `Reconnecting` อัตโนมัติ, คง `session_token` ไว้ใน Storage, เมื่อต่อติดให้กู้คืน Session เดิมและ Sync สถานะข้อสอบ/เวลาปัจจุบันทันที โดย **ไม่สร้างทีมซ้ำ** และ **ไม่นับ Strike**
- **Host หลุดการเชื่อมต่อ:** บันทึกใน `connectivity_events`, ระบบเปลี่ยนสถานะการแข่งขันเป็น `PAUSED` ตามนโยบายที่ตั้งค่าไว้ (หยุดเวลาและเก็บ `timer_remaining_ms`), เมื่อเชื่อมต่อกลับมาให้คืนสถานะเดิมเพื่อให้กรรมการกด `Resume`
- **Server Persistence & Crash Recovery:** ทุก State Transition สำคัญ (ข้อปัจจุบัน, เวลาที่เหลือ, คำตอบที่ส่ง, ผู้ชนะ Buzzer, คะแนน) ถูกบันทึกลง PostgreSQL ทันที (Write-through) ทำให้แม้กด Reload หน้าเว็บหรือ Restart Server ก็สามารถกู้คืนการแข่งขันต่อจากจุดเดิมได้

---

## 7. ความต้องการด้านคุณภาพระบบ (Non-Functional Requirements)

| ด้าน | เป้าหมายการออกแบบ |
|---|---|
| **Real-time Latency** | การกระจาย Event (`question:displayed`, `timer:started`, `buzzer:opened`, `buzzer:winner`) ควรถึง Client ในเครือข่ายห้องแข่งภายใน `< 150ms` (p95) |
| **Concurrency** | รองรับการกด Buzzer และส่งคำตอบพร้อมกันจาก 100+ ทีมใน 1 ห้องแข่งได้โดยไม่มี Race Condition หรือ Deadlock |
| **Security & Integrity** | เฉลยข้อสอบถูกเก็บไว้เฉพาะฝั่ง Server จนกว่าจะถึงสถานะ `ANSWER_REVEALED`; ทุกคำสั่งควบคุมการแข่งขันต้องผ่าน RBAC + Room Membership Verification |
| **Projector Readability** | Host Screen ต้องอ่านได้ชัดเจนจากระยะ 10–20 เมตร (ฟอนต์ขนาดใหญ่, Contrast Ratio ระดับ AAA/AA บนพื้นหลัง `#0B1120`, รองรับภาษาไทยยาวโดยไม่ตัดบรรทัดผิดธรรมชาติ) |
| **Mobile Usability** | Player Remote ต้องรองรับการใช้งานมือเดียว (Thumb-friendly Touch Targets ≥ 48px), ปุ่ม BUZZ ขนาดใหญ่ตอบสนองทันที, โหลดเบาและกินแบตเตอรี่/เน็ตต่ำ |
| **Math & Bilingual Support** | รองรับการแสดงผลสมการคณิตศาสตร์/วิทยาศาสตร์ด้วย **LaTeX (KaTeX)** ตั้งแต่เฟสแรกทั้งบน Host, Referee, Admin Preview และ Player และรองรับการสลับภาษา UI ได้ 2 ภาษา (**TH / EN**) |
| **Deployment Flexibility** | รองรับการ Deploy ได้ทั้ง **Cloud** และ **On-Premise / Local Arena Mode (Docker Compose)** ด้วย Codebase เดียวกัน |

---

## 8. ประเด็นความคลุมเครือ / ข้อกำหนดที่อาจขัดแย้งกันที่ตรวจพบ

จากการวิเคราะห์ข้อกำหนดทั้งหมด พบประเด็นสำคัญที่ต้องรายงานให้เจ้าของโครงการรับทราบก่อนเข้าสู่การออกแบบรายละเอียดเชิงลึก (ดูรายการคำถามฉบับเต็มใน [06-open-questions.md](file:///Users/home/Documents/antigravity/quiz-arena/docs/06-open-questions.md)):

1. **ความสัมพันธ์ระหว่าง Host Screen และ Referee Control:**
   - ในหัวข้อที่ 1 ระบุกลุ่มระบบไว้ 3 ส่วน โดยรวม `Host / Referee Screen` ไว้ด้วยกัน แต่ในหัวข้อที่ 6 กำหนดชัดเจนว่า *"Host Screen ต้องแสดงเฉพาะข้อมูลที่ผู้ชมควรเห็น ห้ามนำเมนู Admin หรือ Control Panel มาแสดงบนจอโปรเจกเตอร์"* และแยกหน้าจอ `HOST` (8 หน้าจอ) ออกจาก `REFEREE` (8 หน้าจอ)
   - **ข้อสรุปทางสถาปัตยกรรม:** ออกแบบเป็น **2 Route แยกกันภายใต้ Live Competition Module เดียวกัน** คือ `/host/:competitionId` (เปิดขึ้นโปรเจกเตอร์แบบ Read-only Audience View) และ `/referee/:competitionId/live` (เปิดบนเครื่องกรรมการเพื่อควบคุม) เพื่อตอบโจทย์ทั้งสองข้อโดยไม่ขัดแย้งกัน
2. **เงื่อนไข Auto-Pause เมื่อ Host หลุดการเชื่อมต่อ:**
   - เมื่อแยกหน้าจอ Host (Projector) และ Referee (Controller) ออกจากกัน ต้องยืนยันว่ากรณีที่ระบบควรเข้าสู่สถานะ `PAUSED` อัตโนมัติ คือเมื่อ **Host Projector หลุด**, เมื่อ **Referee หลุด**, หรือ **ทั้งสองกรณี**
3. **กติกาเพิ่มเติมกลุ่ม B ที่ใช้ค่า Default แบบตั้งค่าได้ก่อน (รอการยืนยันเพิ่มเติมใน [06-open-questions.md](file:///Users/home/Documents/antigravity/quiz-arena/docs/06-open-questions.md)):**
   - เกณฑ์การจัดอันดับเมื่อคะแนนเท่ากัน (Tie-breaker) และการติดลบของคะแนนรวม
   - การจับเวลาใน Round 2 (ช่วงรอ Buzzer / ช่วงเวลาพูดตอบ) และเงื่อนไขจบเวลาก่อนใน Round 1
   - ขอบเขตการนับ Anti-cheat Strike, นโยบาย Duplicate Session และการแจ้งเตือนกรณีหลุดเชื่อมต่อซ้ำผิดปกติ
