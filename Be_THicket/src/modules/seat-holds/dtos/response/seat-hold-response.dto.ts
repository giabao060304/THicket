import { HoldState } from '../../../../common/enums/booking.enums';
import type { Prisma } from '../../../../generated/prisma/client';

export const seatHoldSelect = {
  id: true, matchId: true, status: true, expiresAt: true,
  seatHoldItemsByHold: { select: { matchSeatId: true, matchSection: { select: { sectionId: true } } }, orderBy: { id: 'asc' } },
} satisfies Prisma.SeatHoldSelect;

export class SeatHoldResponseDto {
  static from(hold: Prisma.SeatHoldGetPayload<{ select: typeof seatHoldSelect }>) {
    const remainingSeconds = hold.status === HoldState.ACTIVE
      ? Math.max(0, Math.ceil((hold.expiresAt.getTime() - Date.now()) / 1000))
      : 0;
    return {
      id: hold.id, matchId: hold.matchId, expiresAt: hold.expiresAt, status: hold.status,
      matchSeatIds: hold.seatHoldItemsByHold.flatMap(({ matchSeatId }) => matchSeatId ? [matchSeatId] : []),
      sectionId: hold.seatHoldItemsByHold[0]?.matchSection?.sectionId ?? null,
      quantity: hold.seatHoldItemsByHold.length, remainingSeconds,
    };
  }
}
