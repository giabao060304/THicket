import type { Match, Prisma } from '../../generated/prisma/client';
import { HoldState, MatchSaleState, MatchSeatState, MatchState, OrderState, PaymentState, StaffDuty } from '../enums/booking.enums';
import { AuthExceptions } from '../exceptions/auth.exceptions';
import { BookingExceptions } from '../exceptions/booking.exceptions';
import { isHomeFixture } from '../../config/home-venue.config';
import { activeShift } from './staff-access';

export async function lockBookingMatch(tx: Prisma.TransactionClient, matchId: string) {
  const [match] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM matches WHERE id = ${matchId}::uuid FOR NO KEY UPDATE
  `;
  if (!match) throw BookingExceptions.matchNotFound();
  return tx.match.findUniqueOrThrow({ where: { id: matchId }, include: {
    stadium: { select: { active: true } },
    homeTeam: { select: { active: true } },
    awayTeam: { select: { active: true } },
  } });
}

export function requireOpenSale(
  match: Match & { stadium: { active: boolean }; homeTeam: { active: boolean }; awayTeam: { active: boolean } },
  now: Date,
) {
  if (
    !isHomeFixture(match) || match.status !== MatchState.PUBLISHED ||
    (match.saleStatus !== MatchSaleState.OPEN && match.saleStatus !== MatchSaleState.ON_SALE) ||
    !match.saleStartAt || !match.saleEndAt || match.saleStartAt > now || match.saleEndAt <= now ||
    match.kickoffAt <= now || !match.stadium.active || !match.homeTeam.active || !match.awayTeam.active
  ) throw BookingExceptions.sellingClosed();
}

export async function requireTicketSalesAssignment(
  tx: Prisma.TransactionClient, actorId: string, matchId: string, now: Date,
): Promise<void> {
  const assignment = await tx.staffAssignment.findFirst({
    where: { ...activeShift(now), userId: actorId, matchId, duty: StaffDuty.TICKET_SALES },
    select: { id: true },
  });
  if (!assignment) throw BookingExceptions.assignmentRequired();
}

export async function requireCustomer(tx: Prisma.TransactionClient, userId: string, self: boolean) {
  const user = await tx.user.findUnique({
    where: {
      id: userId, status: 'ACTIVE', deletedAt: null,
      userRolesByUser: { some: { role: { code: 'CUSTOMER' } } },
    },
    select: { id: true, email: true, phone: true },
  });
  if (!user) throw self ? AuthExceptions.missingPermission() : BookingExceptions.customerUnavailable();
  return user;
}

export function readBookingInteger(
  settings: { key: string; value: Prisma.JsonValue }[], key: string, fallback: number, max: number, min = 1,
): number {
  const value = settings.find((entry) => entry.key === key)?.value;
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

export async function releaseHolds(
  tx: Prisma.TransactionClient, holdIds: string[], holdStatus: HoldState.RELEASED | HoldState.EXPIRED, now: Date,
) {
  if (!holdIds.length) return;
  const affected = { holdId: { in: holdIds } };
  await tx.matchSeat.updateMany({
    where: {
      status: MatchSeatState.HELD,
      seatHoldItemsByMatchSeat: { some: { ...affected, releasedAt: null } },
    },
    data: { status: MatchSeatState.AVAILABLE, holdExpiresAt: null },
  });
  await tx.seatHoldItem.updateMany({ where: { ...affected, releasedAt: null }, data: { releasedAt: now } });
  await tx.payment.updateMany({ where: { status: PaymentState.PENDING, order: { ...affected, status: OrderState.PENDING_PAYMENT } },
    data: { status: PaymentState.CANCELLED } });
  await tx.order.updateMany({
    where: { ...affected, status: OrderState.PENDING_PAYMENT },
    data: { status: holdStatus === HoldState.EXPIRED ? OrderState.EXPIRED : OrderState.CANCELLED },
  });
  await tx.seatHold.updateMany({ where: { id: { in: holdIds }, status: HoldState.ACTIVE }, data: { status: holdStatus } });
}

export async function expireMatchHolds(tx: Prisma.TransactionClient, matchId: string, now: Date) {
  const expired = await tx.seatHold.findMany({
    where: { matchId, status: HoldState.ACTIVE, expiresAt: { lte: now } },
    select: { id: true },
  });
  await releaseHolds(tx, expired.map(({ id }) => id), HoldState.EXPIRED, now);
}
