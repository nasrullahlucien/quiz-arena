# QUIZ ARENA — Stage Operator Runbook & Production Readiness Guide

เอกสารคู่มือปฏิบัติการจริงสำหรับทีมงานจัดงาน (Admin, Referee, Host Operator และ Technical Staff) ครอบคลุมตั้งแต่การเตรียมระบบก่อนขึ้นเวที การรันทั้งแบบ Cloud และ Local LAN (Docker Compose) การควบคุมการแข่งขันจริง การกู้คืนเหตุฉุกเฉิน ไปจนถึงการส่งออกผลคะแนนหลังจบงาน

---

## 1. Deployment Modes (Cloud & Local LAN / Arena Mode)

ระบบรองรับทั้ง 2 โหมดตามข้อกำหนดที่ยืนยันไว้ (`Q5.3`):

### 1.1 Local LAN / Arena Mode (แนะนำสำหรับการแข่งขันในหอประชุมที่อินเทอร์เน็ตภายนอกไม่เสถียร)
1. ตรวจสอบไฟล์ `.env` (คัดลอกจาก `.env.example`) ตั้งค่า:
   - `PORT=4000`
   - `NEXT_PUBLIC_API_URL=http://<LAN_IP>:4000`
   - `NEXT_PUBLIC_SOCKET_URL=http://<LAN_IP>:4000`
   - `JWT_SECRET=<random-64-char-secret>`
   - `DATABASE_URL=postgresql://quizarena:quizarena@localhost:5432/quizarena` (หรือเว้นว่างเพื่อใช้ Local JSON Store ในโหมด dev/offline)
2. รันฐานข้อมูล PostgreSQL + Redis ด้วย Docker Compose:
   ```bash
   docker compose up -d
   npm run db:generate
   ```
3. Build และสตาร์ท Server + Web:
   ```bash
   npm run build
   npm run start --workspace=@quiz-arena/server
   npm run start --workspace=@quiz-arena/web
   ```
4. ให้มือถือทุกทีมเชื่อมต่อ Wi-Fi วง LAN เดียวกับเครื่องแม่ข่าย (แนะนำให้แยก AP สำหรับผู้เข้าแข่งขันออกจาก Wi-Fi ผู้ชม)

### 1.2 Cloud Deployment
- Deploy `@quiz-arena/server` (Fastify + Socket.IO) บน Node.js 20+ พร้อม Sticky Session (หากรันหลาย instance ใช้ Redis Adapter) และ Managed PostgreSQL
- Deploy `@quiz-arena/web` (Next.js 15) โดยตั้งค่า `NEXT_PUBLIC_API_URL` และ `NEXT_PUBLIC_SOCKET_URL` ชี้ไปยังโดเมนของ API Server ผ่าน HTTPS/WSS

---

## 2. Pre-Stage Checklist (30 นาทีก่อนเริ่มแข่งขัน)

| ลำดับ | รายการตรวจสอบ | ผู้รับผิดชอบ | เส้นทางในระบบ |
| :--- | :--- | :--- | :--- |
| 1 | ล็อกอิน Admin ตรวจสอบรายการแข่งขันและสถานะเป็น `READY` | Admin | `/admin/competitions` |
| 2 | ตรวจสอบ Immutable Question Snapshots และสูตร LaTeX ทุกข้อ | Admin | `/admin/competitions/:id` |
| 3 | ตรวจสอบโหมดตัวเลือกมือถือ Round 1 (`LETTER_ONLY` หรือ `LETTER_AND_TEXT`) ด้วย Live 375px Preview | Admin เท่านั้น | `/admin/competitions/:id` |
| 4 | พิมพ์หรือแจก QR Code + Team Code + Join PIN ให้ทุกทีม | Admin | `/admin/competitions/:id` (แท็บ Teams) |
| 5 | มอบหมาย Referee และตรวจสิทธิ์ `canAdjustScore` / `canUnlockTeam` | Admin | `/admin/competitions/:id` (แท็บ Referees) |
| 6 | เปิดจอโปรเจกเตอร์ (16:9 Fullscreen `F11`) ที่ `/host/:id` และยืนยันว่าไม่มีเมนูควบคุมใด ๆ บนจอ | Host Operator | `/host/:id` |
| 7 | เปิด Referee Console บน Desktop/Tablet และยืนยันสถานะ `Host: 1 Online` | Referee | `/referee/:id/live` |
| 8 | ให้ทุกทีมสแกน QR Code เข้าร่วมที่ `/play` และยืนยันสถานะ `Online` ครบทุกทีมในแท็บ Teams | Referee | `/referee/:id/live` |

---

## 3. Live Stage Operation Workflow

### 3.1 Round 1: Simultaneous Quiz (ตอบพร้อมกันทุกทีม)
1. กด **START COMPETITION** -> หน้าจอเข้าสู่ `ROUND_INTRO`
2. กด **DISPLAY QUESTION** -> โจทย์ขึ้นบน Host Projector, มือถือผู้เล่นยังคงล็อกปุ่มไว้ (`Get Ready`) เพื่อให้กรรมการอ่านโจทย์ก่อน
3. เมื่ออ่านโจทย์จบ กด **START TIMER** -> มือถือทุกทีมปลดล็อกตัวเลือกตามโหมดที่ตั้งค่า (`LETTER_ONLY` หรือ `LETTER_AND_TEXT`)
4. ผู้เล่นเลือกตัวเลือกและกด **CONFIRM** (ส่งแล้วแก้ไขไม่ได้, ป้องกันส่งซ้ำ, ปิดรับทันทีเมื่อหมดเวลา Server)
5. เมื่อหมดเวลาหรือทุกทีมตอบครบ กด **REVEAL ANSWER** -> เฉลย คำอธิบาย และผลคะแนนถูกคำนวณและแสดงบน Host Display
6. กด **NEXT QUESTION** หรือ **SHOW LEADERBOARD**

### 3.2 Round 2: Buzzer Battle (`VERBAL` Only)
1. กด **DISPLAY QUESTION** -> อ่านโจทย์บนเวที (มือถือแสดง `BUZZER CLOSED`)
2. กด **OPEN BUZZER** -> มือถือทุกทีมที่ยังมีสิทธิ์แสดงปุ่ม **BUZZ** ขนาดใหญ่ (ไม่มีช่องพิมพ์คำตอบบนมือถือ)
3. ทีมแรกที่ Server รับคำขอจะได้สิทธิ์ตอบทันที (Atomic Single-Winner Lock) -> Host Display แสดงชื่อทีมผู้ชนะ + สถานะ `WAITING FOR ANSWER`
4. ทีมผู้ชนะตอบด้วยวาจาบนเวที
5. กรรมการกดตัดสินบน Referee Console:
   - **CORRECT**: บันทึกคะแนนอัตโนมัติ (มี Idempotency Guard ป้องกันกดซ้ำ) และพร้อมไปข้อถัดไป
   - **INCORRECT**: บันทึกผลผิด ตัดสิทธิ์ทีมดังกล่าวในข้อปัจจุบัน (รายชื่อทีมที่หมดสิทธิ์แสดงเฉพาะบน Referee Console เท่านั้น) จากนั้นกรรมการกด **REOPEN BUZZER** ให้ทีมที่เหลือแย่งสิทธิ์ต่อ หรือกด **CLOSE BUZZER** เพื่อจบข้อ

---

## 4. Emergency & Recovery Procedures

### 4.1 กรณีอินเทอร์เน็ตมือถือของทีมหลุด (Player Disconnect)
- **สิ่งที่เกิดขึ้น**: มือถือแสดงหน้า `Reconnecting...` และบันทึกเหตุการณ์ลง `connectivity_events` (**ไม่นับเป็น Anti-Cheat Strike**)
- **วิธีแก้ไข**: เมื่อสัญญาณกลับมา มือถือจะเชื่อมต่อ Socket ใหม่และคืน Session เดิมอัตโนมัติโดยไม่สร้างทีมซ้ำ หากผู้เล่นปิดเบราว์เซอร์ไปโดยไม่ได้ตั้งใจ ให้เข้า `/play` และกรอก Team Code + PIN เดิมเพื่อกู้คืน Session

### 4.2 กรณีจอโปรเจกเตอร์หลุด (Host Projector Disconnect)
- **สิ่งที่เกิดขึ้น**: หากตั้งค่า `hostDisconnectPolicy = AUTO_PAUSE` และ Host เครื่องสุดท้ายหลุดระหว่างแข่ง ระบบจะ **Pause การแข่งขันอัตโนมัติ** พร้อมหยุดและบันทึกเวลาที่เหลือ (`timerRemainingMs`) และบันทึก `HOST_DISCONNECTED` ใน `connectivity_events`
- **วิธีแก้ไข**: เปิดหน้า `/host/:id` กลับขึ้นมาใหม่ (ตรวจสอบใน Referee Console ว่าขึ้น `Host: 1 Online`) แล้วกดปุ่ม **RESUME** เวลาจะนับต่อจากวินาทีที่ค้างไว้

### 4.3 กรณีทีมถูก Lock จาก Anti-Cheat (Strike 2)
- **นโยบาย**: Strike 1 แสดง Warning บนมือถือและแจ้ง Referee; Strike 2 ล็อกทีมชั่วคราว (**ไม่มีการหักคะแนนหรือตัดสิทธิ์อัตโนมัติ**)
- **ข้อจำกัดที่ต้องสื่อสารอย่างโปร่งใส**: Browser API สามารถตรวจจับเฉพาะ `visibilitychange` / `pagehide` เท่านั้น ไม่สามารถรู้ได้ว่าผู้เล่นเปิดแอปใดอยู่หรือใช้อุปกรณ์ภายนอก
- **วิธีปลดล็อก**: กรรมการที่มีสิทธิ์ `canUnlockTeam` กดปุ่ม **Unlock** ที่ชื่อทีมในแท็บ Teams -> กรอก **เหตุผลบังคับ (Mandatory Reason)** -> ยืนยัน (ระบบจะรีเซ็ตตัวนับ Strike และบันทึก `TEAM_UNLOCKED` ลง Audit Log)

### 4.4 กรณีต้องการปรับคะแนนด้วยตนเอง (Manual Score Adjustment)
- กดปุ่ม **Adjust Score** บน Referee Console (ต้องมีสิทธิ์ `canAdjustScore` หรือเป็น Admin)
- เลือกทีม กรอกค่าคะแนนที่ต้องการเพิ่ม/ลด (เช่น `+10` หรือ `-5`) และ **กรอกเหตุผลบังคับ**
- คะแนนจะถูกบันทึกเป็นรายการใหม่แบบ Append-Only ใน `score_ledger` พร้อมบันทึกใน `audit_logs` และอัปเดต Leaderboard ทันที

---

## 5. Post-Competition Export & Audit Verification

1. เมื่อจบข้อสุดท้าย กด **SHOW LEADERBOARD** บนเวที จากนั้นกด **FINISH COMPETITION**
2. เข้าหน้า **Admin -> Score Reports** (`/admin/reports/scores`) หรือหน้าผลคะแนนของการแข่งขัน (`/admin/competitions/:id/results`)
3. ตรวจสอบ Top 3 Podium, ตารางคะแนนแยกรอบ, ประวัติ Manual Score Adjustments, และจำนวน Event ทั้ง 3 หมวด
4. กด **Export CSV** เพื่อดาวน์โหลดไฟล์ `.csv` (เข้ารหัส UTF-8 BOM เปิดภาษาไทยใน Microsoft Excel / Google Sheets ได้ทันที) หรือกด **Print Report** สำหรับพิมพ์เอกสารรับรองผล
5. ตรวจสอบประวัติการกระทำทั้งหมดของกรรมการและผู้ดูแลระบบได้ที่ **Admin -> Audit Logs** (`/admin/audit-logs`)
