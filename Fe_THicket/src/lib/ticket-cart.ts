import { useEffect, useState } from 'react';
import type { Match } from './ticketing';

export type CartLine = { sectionId: string; ticketTypeId: string; quantity: number };
export type CartHold = { id: string; expiresAt: string; version: number; orderId: string | null; lines: CartLine[] };
export type TicketCart = { match: Match; hold: CartHold };

export const cartCount = (hold?: CartHold) => hold?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
export const cartLineKey = ({ sectionId, ticketTypeId }: CartLine) => `${sectionId}/${ticketTypeId}`;

export function useCartSeconds(expiresAt?: string) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!expiresAt) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  return expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000)) : 0;
}

export function cartClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
