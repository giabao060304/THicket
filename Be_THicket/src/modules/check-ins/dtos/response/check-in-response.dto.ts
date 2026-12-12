import type { Prisma } from '../../../../generated/prisma/client';

export const checkInSelect = {
  id: true, ticketId: true, matchId: true, gateId: true, staffId: true, success: true, reason: true, createdAt: true,
} satisfies Prisma.TicketCheckInSelect;
