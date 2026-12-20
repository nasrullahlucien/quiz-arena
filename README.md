# QUIZ ARENA — Academic Competition Management & Real-time Quiz Platform

Web-based Real-time Academic Competition Management Platform designed for **BIS TALENTS ครั้งที่ 17 (2026)** (โรงเรียนอิสลามบาเจาะวิทยา อำเภอบันนังสตา จังหวัดยะลา) and general academic quiz tournaments.

## 4 Core Surfaces
- **Admin Dashboard (`/admin`)**: Events, Question Bank (with **KaTeX LaTeX** math editor), Question Sets, 5-Step Competition Wizard (Immutable Snapshots, Admin-only Round 1 Mobile Option Display with 375px Live Preview), Teams + QR Codes, Referees, Results & UTF-8 CSV Export, Audit Logs, Settings.
- **Referee Control Center (`/referee`)**: Responsive workspace (Desktop 3-col / Tablet 2-col / Mobile single-col with pinned action dock) controlling Round 1 Simultaneous Quiz, Round 2 Buzzer Battle (`VERBAL` Only), Pause/Resume, Manual Score Adjustment (mandatory reason), Team Lock/Unlock, and 3-category Events (`Anti-Cheat`, `Connectivity`, `Session`).
- **Host Projector Display (`/host/:competitionId`)**: 16:9 Audience-First stage display with Event Poster Waiting Screen, zero answer leakage before reveal, zero internal/eliminated/anti-cheat exposure, and `AUTO_PAUSE` on disconnect.
- **Player Remote (`/play`)**: Mobile-first team remote (1 device/team) with QR/Code Join, Round 1 Configurable Options (`LETTER_ONLY` / `LETTER_AND_TEXT`), Round 2 Giant `BUZZ` button, 2-Strike Focus Monitor, and automatic `Reconnecting...` session recovery.

## Quick Start (Local Development)
```bash
npm install
npm run dev:server   # API + Socket.IO on http://localhost:4000
npm run dev:web      # Next.js 15 Web App on http://localhost:3000
```

## Documentation
- [System Design Index](docs/README.md)
- [Stage Operator Runbook](docs/08-stage-operator-runbook.md)
- [Official User Manual (MD / PDF / DOCX)](docs/09-user-manual.md)
- [Cloud Deployment Guide (GitHub + Vercel + Render/Railway)](docs/10-cloud-deployment-guide.md)
