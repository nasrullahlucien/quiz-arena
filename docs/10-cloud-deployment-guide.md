# คู่มือการ Push ขึ้น GitHub และ Deploy ขึ้น Cloud (Vercel + Render / Railway)

คู่มือฉบับย่อสำหรับนำระบบ **QUIZ ARENA** ขึ้นออนไลน์ผ่าน GitHub (`https://github.com/nasrullahlucien/`) เพื่อให้ผู้เข้าแข่งขันทุกคนสามารถใช้ **4G/5G หรือ Wi-Fi ใดก็ได้** เข้าร่วมการแข่งขันได้อย่างเสถียร

---

## ขั้นตอนที่ 1: สร้าง Repository และ Push โค้ดขึ้น GitHub

1. เปิด `https://github.com/new` (ภายใต้บัญชี `nasrullahlucien`)
2. ตั้งชื่อ Repository ว่า **`quiz-arena`** (เลือก `Private` หรือ `Public` ตามต้องการ) แล้วกด **Create repository** *(ไม่ต้องติ๊ก Add README หรือ .gitignore เพราะในโปรเจกต์เตรียมไว้ครบแล้ว)*
3. เปิด Terminal ในโฟลเดอร์โปรเจกต์แล้วรันคำสั่ง:
   ```bash
   git remote add origin https://github.com/nasrullahlucien/quiz-arena.git
   git push -u origin main
   ```

---

## ขั้นตอนที่ 2: Deploy Backend (`apps/server`) บน Render หรือ Railway

> **สำคัญ:** Backend ทำหน้าที่เป็น Real-time Socket.IO Server + REST API ต้อง Deploy ก่อนเพื่อเอา URL ไปใส่ใน Frontend

### ตัวเลือก A: Render (รองรับ `render.yaml` Blueprint อัตโนมัติ)
1. สมัคร/เข้าสู่ระบบที่ [render.com](https://render.com) ด้วยบัญชี GitHub
2. กด **New -> Blueprint** -> เลือก Repository `nasrullahlucien/quiz-arena`
3. Render จะอ่านไฟล์ `render.yaml` ให้อัตโนมัติ (ตั้งค่า Docker, Region Singapore ใกล้ไทย, Health Check `/health`, และ Persistent Disk `/var/data` 1 GB เพื่อไม่ให้ข้อมูลหายเมื่อรีสตาร์ท)
4. หลัง Deploy เสร็จ จด URL ของเซิร์ฟเวอร์ไว้ เช่น `https://quiz-arena-server.onrender.com`

### ตัวเลือก B: Railway (ใช้งานง่าย ไม่มี sleep)
1. เข้า [railway.app](https://railway.app) ด้วยบัญชี GitHub -> **New Project -> Deploy from GitHub repo** -> เลือก `quiz-arena`
2. Railway จะอ่าน `railway.json` และ `apps/server/Dockerfile` อัตโนมัติ
3. ไปที่แท็บ **Volumes** -> กด **Add Volume** mount ที่ `/var/data`
4. ไปที่แท็บ **Variables** เพิ่มค่า:
   - `NODE_ENV=production`
   - `DATA_DIR=/var/data`
   - `COOKIE_SECURE=true`
   - `JWT_SECRET=<สุ่มรหัสยาว 32+ ตัวอักษร>`
   - `CORS_ORIGIN=https://<โดเมน-vercel-ของคุณ>` *(มาอัปเดตอีกครั้งหลังขั้นตอนที่ 3)*
5. กด **Generate Domain** แล้วจด URL ไว้ เช่น `https://quiz-arena-server-production.up.railway.app`

---

## ขั้นตอนที่ 3: Deploy Frontend (`apps/web`) บน Vercel

1. เข้า [vercel.com](https://vercel.com) ด้วยบัญชี GitHub -> **Add New -> Project** -> Import `nasrullahlucien/quiz-arena`
2. ตั้งค่า **Root Directory** เป็น `apps/web`
3. เพิ่ม **Environment Variables** 2 ตัว (ใช้ URL Backend จากขั้นตอนที่ 2 ไม่มี `/` ต่อท้าย):
   - `NEXT_PUBLIC_API_URL` = `https://quiz-arena-server.onrender.com` *(หรือ URL Railway)*
   - `NEXT_PUBLIC_SOCKET_URL` = `https://quiz-arena-server.onrender.com` *(หรือ URL Railway)*
4. กด **Deploy** -> รอประมาณ 1–2 นาที จะได้ URL หน้าเว็บ เช่น `https://quiz-arena-xxx.vercel.app`

---

## ขั้นตอนที่ 4: ผูก CORS ให้เสร็จสมบูรณ์ (สำคัญมาก!)

1. กลับไปที่หน้า **Environment Variables** ของ Backend (บน Render หรือ Railway)
2. แก้ค่า `CORS_ORIGIN` ให้ตรงกับ URL ของ Vercel (ห้ามมี `/` ต่อท้าย) เช่น:
   ```text
   CORS_ORIGIN=https://quiz-arena-xxx.vercel.app
   ```
3. บันทึกและ Restart/Redeploy Backend 1 ครั้ง

---

## ขั้นตอนที่ 5: ตรวจสอบก่อนใช้งานจริง

1. เปิด `https://<URL-Backend>/health` -> ต้องขึ้น `{"status":"ok","service":"quiz-arena-server",...}`
2. เปิด `https://<URL-Vercel>/admin/login` -> ล็อกอินด้วย `superadmin@quizarena.local` / `quizarena123`
3. **เปลี่ยนรหัสผ่านหรือสร้างบัญชี Admin/Referee จริง** ในเมนู **Users & Roles** ก่อนวันแข่งขันจริง
4. ทดสอบเปิด `/play` จากมือถือที่ใช้ **4G/5G** เพื่อยืนยันว่าเชื่อมต่อ Real-time ผ่าน `wss://` ได้สมบูรณ์ครับ
