'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getStaffToken } from '@/lib/api';

export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';

export function createArenaSocket(auth: {
  role: 'referee' | 'host' | 'player';
  competitionId: string;
  teamSessionToken?: string;
  staffToken?: string;
}): Socket {
  const enrichedAuth =
    auth.role === 'referee' || auth.role === 'host'
      ? {
          ...auth,
          staffToken: auth.staffToken ?? getStaffToken() ?? undefined,
        }
      : auth;

  return io(SOCKET_URL, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 4000,
    auth: enrichedAuth,
  });
}

/**
 * Computes smooth remaining seconds using Server Clock Offset (NTP-lite)
 * so Host, Referee, and Player countdowns stay synchronized regardless of device clock skew.
 */
export function useSyncedRemainingSec(params: {
  phase: string;
  isPaused: boolean;
  timerEndsAt?: string | null;
  timerRemainingMs?: number | null;
  defaultDurationSec?: number;
  clockOffsetMs: number;
}): number {
  const {
    phase,
    isPaused,
    timerEndsAt,
    timerRemainingMs,
    defaultDurationSec = 30,
    clockOffsetMs,
  } = params;

  const computeNow = () => {
    if (phase === 'TIMER_FINISHED') return 0;
    if (isPaused && typeof timerRemainingMs === 'number') {
      return Math.ceil(Math.max(0, timerRemainingMs) / 1000);
    }
    if (phase === 'TIMER_RUNNING' && timerEndsAt) {
      const serverNow = Date.now() + clockOffsetMs;
      const endsMs = new Date(timerEndsAt).getTime();
      return Math.ceil(Math.max(0, endsMs - serverNow) / 1000);
    }
    return defaultDurationSec;
  };

  const [sec, setSec] = useState<number>(computeNow);

  useEffect(() => {
    setSec(computeNow());
    if (phase !== 'TIMER_RUNNING' || isPaused || !timerEndsAt) return;
    const id = window.setInterval(() => {
      setSec(computeNow());
    }, 200);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isPaused, timerEndsAt, timerRemainingMs, defaultDurationSec, clockOffsetMs]);

  return sec;
}
