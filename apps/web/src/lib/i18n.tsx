'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Locale } from '@quiz-arena/shared';

export const DICTIONARY = {
  th: {
    brand: 'QUIZ ARENA',
    subtitle: 'แพลตฟอร์มบริหารจัดการแข่งขันตอบปัญหาทางวิชาการแบบ Real-time',
    milestoneBadge: 'พร้อมใช้งานจริง (Live)',
    langSwitch: 'TH / EN',
    surfaces: {
      admin: 'Admin Dashboard',
      adminDesc: 'จัดการกิจกรรม, คลังข้อสอบ (LaTeX), Wizard 5 ขั้น, และตั้งค่าตัวเลือกมือถือ Round 1',
      referee: 'Referee Control Center',
      refereeDesc: 'Workspace แบบ Responsive (Desktop 3-col / Tablet 2-col / Mobile Single-col) คุมเวลาและ Buzzer',
      host: 'Host Projector Display',
      hostDesc: 'จอโปรเจกเตอร์ 16:9 สำหรับผู้ชมเท่านั้น (Audience-First, KaTeX, Leaderboard)',
      player: 'Player Remote',
      playerDesc: 'หน้าจอมือถือผู้เข้าแข่งขัน (Round 1 Configurable Options & Round 2 Verbal Buzzer)',
    },
    openSurface: 'เปิดดูหน้าจอ',
    adminNav: {
      dashboard: 'ภาพรวมระบบ',
      events: 'กิจกรรม (Events)',
      competitions: 'การแข่งขัน',
      questions: 'คลังข้อสอบ',
      sets: 'ชุดข้อสอบ',
      teams: 'จัดการทีม',
      referees: 'กรรมการ',
      reports: 'รายงานคะแนน',
      audit: 'Audit Logs',
      settings: 'ตั้งค่าระบบ',
    },
    admin: {
      liveNow: 'กำลังแข่งขันสด',
      openReferee: 'เปิด Referee Console',
      openHost: 'เปิด Host Display',
      upcoming: 'การแข่งขันที่กำลังจะมาถึง',
      quickActions: 'คำสั่งด่วน',
      recentActivities: 'กิจกรรมล่าสุด',
      mobileOptionTitle: 'ตั้งค่ารูปแบบตัวเลือกมือถือ Round 1 (เฉพาะ Admin)',
      mobileOptionNote:
        'กำหนดระดับรอบเท่านั้น (ไม่มี Override รายข้อ) — หากแก้ไขหลังการแข่งขันเริ่มแล้วจะไม่กระทบคำถามที่กำลังดำเนินอยู่',
      letterOnly: 'LETTER_ONLY (เฉพาะ A / B / C / D)',
      letterAndText: 'LETTER_AND_TEXT (รหัสพร้อมข้อความ)',
      mobilePreview: 'ตัวอย่างหน้าจอมือถือผู้เข้าแข่งขัน (Live Mobile Preview)',
    },
    referee: {
      title: 'Referee Live Control',
      hostOnline: 'Host เชื่อมต่อแล้ว',
      pause: 'พักการแข่งขัน',
      resume: 'แข่งต่อ',
      questionQueue: 'รายการข้อสอบ',
      teamsAlerts: 'ทีมและการแจ้งเตือน',
      answerKey: 'เฉลยอ้างอิง (เห็นเฉพาะกรรมการ)',
      startTimer: 'START TIMER',
      revealAnswer: 'REVEAL ANSWER',
      openBuzzer: 'OPEN BUZZER',
      reopenBuzzer: 'REOPEN BUZZER',
      correct: 'CORRECT',
      incorrect: 'INCORRECT',
      eliminatedTitle: 'ทีมที่หมดสิทธิ์ในข้อนี้ (แสดงเฉพาะจอกรรมการ)',
      browserLimitNote:
        'หมายเหตุ: Browser ไม่สามารถตรวจจับการโกงได้ 100% การหลุดอินเทอร์เน็ตตามปกติไม่ถูกนับเป็น Strike อัตโนมัติ',
    },
    host: {
      waitingForAnswer: 'WAITING FOR ANSWER',
      buzzerOpen: 'BUZZER OPEN',
      buzzerClosed: 'BUZZER CLOSED',
      correctResult: 'CORRECT',
      incorrectResult: 'INCORRECT',
      submittedCount: 'ส่งคำตอบแล้ว',
      teamsUnit: 'ทีม',
      leaderboardTitle: 'ตารางอันดับคะแนน',
      overall: 'คะแนนรวม',
      round1: 'รอบ 1',
      round2: 'รอบ 2',
    },
    player: {
      confirmAnswer: 'ยืนยันคำตอบ (CONFIRM)',
      answerSubmitted: 'บันทึกคำตอบแล้ว — ไม่สามารถแก้ไขได้',
      buzzerOpen: 'BUZZER OPEN',
      buzzerClosed: 'BUZZER CLOSED',
      youWon: 'YOU WON',
      youWonSub: 'ทีมของคุณได้สิทธิ์ตอบ! กรุณาตอบคำถามด้วยวาจากับกรรมการบนเวที',
      notSelected: 'NOT SELECTED',
      notSelectedSub: 'ทีมอื่นกดได้ก่อน — กรุณารอผลการตัดสินจากกรรมการ',
      eliminated: 'INCORRECT — หมดสิทธิ์กด Buzzer ในข้อนี้',
      teamLocked: 'ทีมถูกล็อกชั่วคราว',
      teamLockedSub: 'ตรวจพบการออกจากหน้าจอครั้งที่ 2 กรุณาแจ้งกรรมการเพื่อปลดล็อก (ไม่ได้ถูกตัดสิทธิ์หรือหักคะแนนอัตโนมัติ)',
      reconnecting: 'กำลังเชื่อมต่อใหม่...',
      reconnectingSub: 'กรุณาอย่าปิดหน้านี้ ระบบจะกู้คืน Session เดิมให้อัตโนมัติ (ไม่นับเป็น Strike)',
    },
  },
  en: {
    brand: 'QUIZ ARENA',
    subtitle: 'Academic Competition Management & Real-time Quiz Platform',
    milestoneBadge: 'พร้อมใช้งานจริง (Live)',
    langSwitch: 'TH / EN',
    surfaces: {
      admin: 'Admin Dashboard',
      adminDesc: 'Events, Question Bank (LaTeX), 5-Step Setup Wizard, and Round 1 Mobile Options Config',
      referee: 'Referee Control Center',
      refereeDesc: 'Responsive Workspace (Desktop 3-col / Tablet 2-col / Mobile Single-col) for Live Timing & Buzzer',
      host: 'Host Projector Display',
      hostDesc: 'Audience-Only 16:9 Stage Display (KaTeX Equations, Buzzer Status, Leaderboard)',
      player: 'Player Remote',
      playerDesc: 'Mobile-First Team Remote (Round 1 Configurable Options & Round 2 Verbal Buzzer)',
    },
    openSurface: 'Open Surface',
    adminNav: {
      dashboard: 'Dashboard',
      events: 'Events',
      competitions: 'Competitions',
      questions: 'Question Bank',
      sets: 'Question Sets',
      teams: 'Teams',
      referees: 'Referees',
      reports: 'Score Reports',
      audit: 'Audit Logs',
      settings: 'Settings',
    },
    admin: {
      liveNow: 'Live Competition',
      openReferee: 'Open Referee Console',
      openHost: 'Launch Host Display',
      upcoming: 'Upcoming Competitions',
      quickActions: 'Quick Actions',
      recentActivities: 'Recent Activities',
      mobileOptionTitle: 'Round 1 Mobile Option Display (Admin Only)',
      mobileOptionNote:
        'Round-level setting only (no per-question override). Edits made after start will not affect the currently active question.',
      letterOnly: 'LETTER_ONLY (A / B / C / D only)',
      letterAndText: 'LETTER_AND_TEXT (Option key + text)',
      mobilePreview: 'Player Remote Live Mobile Preview',
    },
    referee: {
      title: 'Referee Live Control',
      hostOnline: 'Host Online',
      pause: 'Pause',
      resume: 'Resume',
      questionQueue: 'Question Queue',
      teamsAlerts: 'Teams & Alerts',
      answerKey: 'Reference Answer Key (Referee Only)',
      startTimer: 'START TIMER',
      revealAnswer: 'REVEAL ANSWER',
      openBuzzer: 'OPEN BUZZER',
      reopenBuzzer: 'REOPEN BUZZER',
      correct: 'CORRECT',
      incorrect: 'INCORRECT',
      eliminatedTitle: 'Eliminated Teams for Current Question (Referee Only)',
      browserLimitNote:
        'Note: Browsers cannot detect 100% of cheating. Normal disconnections are never counted as anti-cheat strikes automatically.',
    },
    host: {
      waitingForAnswer: 'WAITING FOR ANSWER',
      buzzerOpen: 'BUZZER OPEN',
      buzzerClosed: 'BUZZER CLOSED',
      correctResult: 'CORRECT',
      incorrectResult: 'INCORRECT',
      submittedCount: 'Submitted',
      teamsUnit: 'teams',
      leaderboardTitle: 'Live Leaderboard',
      overall: 'Total',
      round1: 'R1',
      round2: 'R2',
    },
    player: {
      confirmAnswer: 'CONFIRM ANSWER',
      answerSubmitted: 'Answer Submitted — Locked & Immutable',
      buzzerOpen: 'BUZZER OPEN',
      buzzerClosed: 'BUZZER CLOSED',
      youWon: 'YOU WON',
      youWonSub: 'Your team won the buzz! Please answer verbally to the referee.',
      notSelected: 'NOT SELECTED',
      notSelectedSub: 'Another team buzzed first — waiting for referee judgment.',
      eliminated: 'INCORRECT — Eliminated for this question',
      teamLocked: 'Team Temporarily Locked',
      teamLockedSub: '2nd tab-leave detected. Please notify a referee to unlock (no automatic disqualification or point penalty).',
      reconnecting: 'Reconnecting...',
      reconnectingSub: 'Please keep this page open. Your session will be restored automatically (not counted as a strike).',
    },
  },
} as const;

type Dict = (typeof DICTIONARY)[Locale];

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: Dict;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('th');

  useEffect(() => {
    const saved = window.localStorage.getItem('qa_locale');
    if (saved === 'th' || saved === 'en') {
      setLocaleState(saved);
    }
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem('qa_locale', next);
    document.documentElement.lang = next;
  };

  const toggleLocale = () => setLocale(locale === 'th' ? 'en' : 'th');

  return (
    <I18nContext.Provider
      value={{
        locale,
        setLocale,
        toggleLocale,
        t: DICTIONARY[locale],
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
