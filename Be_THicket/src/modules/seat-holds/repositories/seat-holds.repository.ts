import { Injectable } from '@nestjs/common';
import { HoldState, OrderState, TicketState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import {
  expireMatchHolds, lockBookingMatch, readBookingInteger, releaseHolds, requireCustomer,
  requireOpenSale, requireTicketSalesAssignment,
} from '../../../common/utils/booking-inventory';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { checkoutTransaction } from '../../../common/utils/checkout-transaction';
import { lockStadium } from '../../../common/utils/venue-layout';
import { homeSections, zoneAvailability } from '../../../common/utils/zone-inventory';
import type { CreateHoldDto } from '../dtos/request/create-hold.dto';
import type { CartLineDto, UpdateCartDto } from '../dtos/request/update-cart.dto';
import { seatHoldSelect } from '../dtos/response/seat-hold-response.dto';

const settingsKeys = ['seat_hold.duration_seconds', 'ticket.max_per_order', 'ticket.max_per_customer_per_match'];
const cartDurationMs = 30 * 60_000;
const lineKey = ({ sectionId, ticketTypeId }: CartLineDto) => `${sectionId}/${ticketTypeId}`;
const cartSelect = {
  id: true, expiresAt: true, cartVersion: true, ordersByHold: { select: { id: true } },
  seatHoldItemsByHold: {
    where: { releasedAt: null }, select: { ticketTypeId: true, matchSection: { select: { sectionId: true } } },
  },
} satisfies Prisma.SeatHoldSelect;
type CartHold = Prisma.SeatHoldGetPayload<{ select: typeof cartSelect }>;

function cartSnapshot(hold: CartHold) {
  const lines = new Map<string, CartLineDto>();
  for (const { ticketTypeId, matchSection } of hold.seatHoldItemsByHold) {
    if (!ticketTypeId || !matchSection) continue;
    const line = { sectionId: matchSection.sectionId, ticketTypeId, quantity: 1 };
    const key = lineKey(line);
    const current = lines.get(key);
    if (current) current.quantity++;
    else lines.set(key, line);
  }
  return { id: hold.id, expiresAt: hold.expiresAt, version: hold.cartVersion!,
    orderId: hold.ordersByHold?.id ?? null, lines: [...lines.values()] };
}

@Injectable()
export class SeatHoldsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async cart(matchId: string, actorId: string) {
    const hold = await this.prisma.seatHold.findFirst({
      where: { matchId, userId: actorId, cartVersion: { not: null }, status: HoldState.ACTIVE, expiresAt: { gt: new Date() } },
      select: cartSelect,
    });
    return hold ? cartSnapshot(hold) : null;
  }

  updateCart(matchId: string, actorId: string, body: UpdateCartDto) {
    const { lines } = body;
    const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
    if (new Set(lines.map(lineKey)).size !== lines.length || quantity > 6) throw BookingExceptions.limitExceeded();

    return checkoutTransaction(this.prisma, async (tx) => {
      const match = await lockBookingMatch(tx, matchId);
      const now = new Date();
      requireOpenSale(match, now);
      await requireCustomer(tx, actorId, true);
      await expireMatchHolds(tx, matchId, now);

      const existing = await tx.seatHold.findFirst({
        where: { matchId, userId: actorId, cartVersion: { not: null }, status: HoldState.ACTIVE }, select: cartSelect,
      });
      if (existing?.ordersByHold) throw BookingExceptions.cartPaymentStarted();
      if (existing && (!body.holdId || body.holdId === existing.id)) {
        const snapshot = cartSnapshot(existing);
        if (snapshot.lines.length === lines.length && snapshot.lines.every((old) =>
          lines.some((line) => lineKey(line) === lineKey(old) && line.quantity === old.quantity))) return snapshot;
      }
      if ((existing?.id ?? undefined) !== body.holdId || (existing?.cartVersion ?? undefined) !== body.version) {
        throw BookingExceptions.cartChanged();
      }

      const settings = await tx.setting.findMany({ where: { key: { in: settingsKeys.slice(1) } }, select: { key: true, value: true } });
      const orderLimit = readBookingInteger(settings, 'ticket.max_per_order', 6, 6);
      const customerLimit = readBookingInteger(settings, 'ticket.max_per_customer_per_match', 6, 100);
      const held = await tx.seatHoldItem.count({
        where: { releasedAt: null, hold: { userId: actorId, matchId, id: existing ? { not: existing.id } : undefined,
          status: HoldState.ACTIVE, expiresAt: { gt: now } } },
      });
      const bought = await tx.orderItem.count({
        where: { ticketsByOrderItem: { is: { status: { not: TicketState.REFUNDED } } },
          order: { customerId: actorId, matchId, status: { in: [OrderState.CONFIRMED, OrderState.REFUND_PENDING, OrderState.PARTIALLY_REFUNDED] } } },
      });
      if (quantity > orderLimit || bought + held + quantity > customerLimit) throw BookingExceptions.limitExceeded();
      if (!(await lockStadium(tx, match.stadiumId)).active) throw BookingExceptions.sellingClosed();

      const prices = await tx.matchTicketPrice.findMany({
        where: { matchId, OR: lines.map(({ sectionId, ticketTypeId }) => ({ sectionId, ticketTypeId })),
          section: { ...homeSections(match.stadiumId), OR: [{ gate: { active: true } }, { gateId: null, stand: { gate: { active: true } } }] } },
        select: { sectionId: true, ticketTypeId: true },
      });
      if (prices.length !== lines.length) throw BookingExceptions.zoneUnavailable();
      const zones = new Map((await zoneAvailability(tx, matchId, now, existing?.id)).map((zone) => [zone.sectionId, zone]));
      const requested = new Map<string, number>();
      const items = lines.flatMap(({ sectionId, ticketTypeId, quantity: lineQuantity }) => {
        const zone = zones.get(sectionId);
        const demand = (requested.get(sectionId) ?? 0) + lineQuantity;
        requested.set(sectionId, demand);
        if (!zone || demand > zone.available) throw BookingExceptions.zoneUnavailable();
        return Array.from({ length: lineQuantity }, () => ({ matchSectionId: zone.id, ticketTypeId }));
      });

      if (existing) {
        await tx.seatHoldItem.deleteMany({ where: { holdId: existing.id, releasedAt: null } });
        return cartSnapshot(await tx.seatHold.update({ where: { id: existing.id },
          data: { cartVersion: { increment: 1 }, seatHoldItemsByHold: { createMany: { data: items } } }, select: cartSelect }));
      }
      const expiresAt = new Date(Math.min(now.getTime() + cartDurationMs, match.saleEndAt!.getTime(), match.kickoffAt.getTime()));
      return cartSnapshot(await tx.seatHold.create({
        data: { matchId, userId: actorId, cartVersion: 1, expiresAt, seatHoldItemsByHold: { createMany: { data: items } } }, select: cartSelect,
      }));
    });
  }

  create(body: CreateHoldDto, actorId: string, counter: boolean, customerId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, body.matchId);
      const now = new Date();
      requireOpenSale(match, now);
      await expireMatchHolds(tx, body.matchId, now);
      if (counter) await requireTicketSalesAssignment(tx, actorId, match.id, now);
      const userId = counter ? customerId : actorId;
      if (userId) await requireCustomer(tx, userId, !counter);

      const settings = await tx.setting.findMany({ where: { key: { in: settingsKeys } }, select: { key: true, value: true } });
      const maxOrder = readBookingInteger(settings, 'ticket.max_per_order', 6, 6);
      const maxCustomer = readBookingInteger(settings, 'ticket.max_per_customer_per_match', 6, 100);
      if (body.quantity > maxOrder) throw BookingExceptions.limitExceeded();
      if (userId) {
        const held = await tx.seatHoldItem.count({
          where: { releasedAt: null, hold: { userId, matchId: match.id, status: HoldState.ACTIVE, expiresAt: { gt: now } } },
        });
        const bought = await tx.orderItem.count({
          where: { ticketsByOrderItem: { is: { status: { not: TicketState.REFUNDED } } },
            order: { customerId: userId, matchId: match.id, status: {
            in: [OrderState.CONFIRMED, OrderState.REFUND_PENDING, OrderState.PARTIALLY_REFUNDED],
          } } },
        });
        if (held + bought + body.quantity > maxCustomer) throw BookingExceptions.limitExceeded();
      }

      if (!(await lockStadium(tx, match.stadiumId)).active) throw BookingExceptions.sellingClosed();
      const section = await tx.section.findFirst({
        where: { id: body.sectionId, ...homeSections(match.stadiumId),
          OR: [{ gate: { active: true } }, { gateId: null, stand: { gate: { active: true } } }],
          matchTicketPricesBySection: { some: { matchId: match.id, ticketTypeId: body.ticketTypeId } } },
        select: { id: true },
      });
      if (!section) throw BookingExceptions.zoneUnavailable();
      const zone = (await zoneAvailability(tx, match.id, now)).find((entry) => entry.sectionId === section.id);
      if (!zone || body.quantity > zone.available) throw BookingExceptions.zoneUnavailable();
      const ttl = readBookingInteger(settings, 'seat_hold.duration_seconds', 600, 86_400);
      const expiresAt = new Date(Math.min(now.getTime() + ttl * 1000, match.saleEndAt!.getTime(), match.kickoffAt.getTime()));
      return tx.seatHold.create({
        data: {
          matchId: match.id, userId, createdBy: counter ? actorId : undefined, expiresAt, status: HoldState.ACTIVE,
          seatHoldItemsByHold: { createMany: { data: Array.from({ length: body.quantity }, () => ({ matchSectionId: zone.id })) } },
        },
        select: seatHoldSelect,
      });
    });
  }

  async get(id: string, actorId: string) {
    const scope = { id, OR: [{ userId: actorId, createdBy: null }, { createdBy: actorId }] };
    const location = await this.prisma.seatHold.findFirst({ where: scope, select: { matchId: true, createdBy: true } });
    if (!location) throw BookingExceptions.holdNotFound();
    return this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, location.matchId);
      const now = new Date();
      if (location.createdBy) await requireTicketSalesAssignment(tx, actorId, location.matchId, now);
      await expireMatchHolds(tx, location.matchId, now);
      return tx.seatHold.findFirstOrThrow({ where: scope, select: seatHoldSelect });
    });
  }

  async cancel(id: string, actorId: string) {
    const scope = { id, OR: [{ userId: actorId, createdBy: null }, { createdBy: actorId }] };
    const location = await this.prisma.seatHold.findFirst({ where: scope, select: { matchId: true, createdBy: true } });
    if (!location) throw BookingExceptions.holdNotFound();
    const state = await this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, location.matchId);
      const now = new Date();
      if (location.createdBy) await requireTicketSalesAssignment(tx, actorId, location.matchId, now);
      await expireMatchHolds(tx, location.matchId, now);
      const hold = await tx.seatHold.findFirstOrThrow({ where: scope, select: { status: true, ordersByHold: { select: { id: true } } } });
      if (hold.status === HoldState.RELEASED) return true;
      if (hold.status !== HoldState.ACTIVE || hold.ordersByHold) return false;
      await releaseHolds(tx, [id], HoldState.RELEASED, now);
      return true;
    });
    if (!state) throw BookingExceptions.holdInactive();
  }

  async sweep() {
    const expired = await this.prisma.seatHold.findMany({
      where: { status: HoldState.ACTIVE, expiresAt: { lte: new Date() } },
      orderBy: { expiresAt: 'asc' }, take: 100, select: { matchId: true },
    });
    for (const matchId of new Set(expired.map((hold) => hold.matchId))) {
      await this.prisma.$transaction(async (tx) => {
        await lockBookingMatch(tx, matchId);
        await expireMatchHolds(tx, matchId, new Date());
      });
    }
  }
}
