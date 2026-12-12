import { useEffect, useState } from 'react';
import type { Match } from '@/lib/ticketing';

export type Shift = {
  id: string; matchId: string; match: Match; duty: string; period: string | null;
  startsAt: string | null; endsAt: string | null; cancelledAt: string | null;
  clockedInAt: string | null; clockedOutAt: string | null;
  gateId: string | null; gate: { name: string | null; code: string } | null;
};

export const shiftPeriods: Record<string, string> = {
  MORNING: 'Ca sáng · 08:00–11:00',
  AFTERNOON: 'Ca chiều · 13:00–18:00',
  EVENING: 'Ca tối · 18:00–23:00',
};

export function useClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export function withinShift(shift: Shift, now: number) {
  return !shift.cancelledAt && !!shift.startsAt && !!shift.endsAt &&
    Date.parse(shift.startsAt) <= now && Date.parse(shift.endsAt) > now;
}

export const inShift = (shift: Shift, now: number) => withinShift(shift, now) &&
  !!shift.clockedInAt && Date.parse(shift.clockedInAt) <= now && !shift.clockedOutAt;
