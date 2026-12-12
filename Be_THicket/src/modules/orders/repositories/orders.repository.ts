import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { HoldState, MatchSeatState, OrderChannel, OrderState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { expireMatchHolds, lockBookingMatch, readBookingInteger, releaseHolds, requireTicketSalesAssignment } from '../../../common/utils/booking-inventory';
import { checkoutTransaction } from '../../../common/utils/checkout-transaction';
import { escapeSearch } from '../../../common/utils/escape-search';
import { counterWorkScope } from '../../../common/utils/staff-access';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { PromotionsService } from '../../promotions/services/promotions.service';
import type { CreateOrderDto, ListOrdersDto } from '../dtos/request/order.dto';
import { orderSelect } from '../dtos/response/order-response.dto';

export const orderActorScope = (actorId: string): Prisma.OrderWhereInput =>
  ({ OR: [{ customerId: actorId }, counterWorkScope(actorId)] });

@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService, private readonly promotions: PromotionsService) {}

  list({ limit, cursor, search, status, matchId, channel }: ListOrdersDto, scope: Prisma.OrderWhereInput) {
    const term = escapeSearch(search);
    return this.prisma.order.findMany({
      where: {
        status, matchId, channel, id: cursor ? { gt: cursor } : undefined,
        AND: [
          scope,
          ...(term ? [{ OR: [
            { code: { contains: term } }, { customerEmail: { contains: term } }, { customerPhone: { contains: term } },
          ] }] : []),
        ],
      },
      orderBy: { id: 'asc' }, take: limit + 1, select: orderSelect,
    });
  }

  async get(id: string, actorId: string) {
    const where = { id, ...orderActorScope(actorId) };
    const order = await this.prisma.order.findFirst({ where, select: orderSelect });
    if (!order) throw BookingExceptions.orderNotFound();
    if (order.status !== OrderState.PENDING_PAYMENT || order.expiresAt > new Date()) return order;
    return this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, order.matchId);
      await expireMatchHolds(tx, order.matchId, new Date());
      return tx.order.findFirstOrThrow({ where, select: orderSelect });
    });
  }

  async prepare(body: CreateOrderDto, actorId: string, persist: boolean) {
    const where = { id: body.holdId, OR: [{ userId: actorId, createdBy: null }, { createdBy: actorId }] };
    const location = await this.prisma.seatHold.findFirst({ where, select: { matchId: true, createdBy: true } });
    if (!location) throw BookingExceptions.holdNotFound();
    return checkoutTransaction(this.prisma, async (tx) => {
      await lockBookingMatch(tx, location.matchId);
      const now = new Date();
      if (location.createdBy) await requireTicketSalesAssignment(tx, actorId, location.matchId, now);
      await expireMatchHolds(tx, location.matchId, now);
      if (persist) {
        const existing = await tx.order.findUnique({ where: { holdId: body.holdId }, select: orderSelect });
        if (existing) return { order: existing } as const;
      }
      const hold = await tx.seatHold.findFirstOrThrow({
        where, include: {
          user: { select: { email: true, phone: true } },
          seatHoldItemsByHold: {
            where: { releasedAt: null }, orderBy: [{ matchSeatId: 'asc' }, { id: 'asc' }],
            select: { matchSeatId: true, matchSectionId: true, ticketTypeId: true, matchSection: { select: { sectionId: true, matchId: true } },
              matchSeat: { select: { status: true, seat: { select: { row: { select: { sectionId: true } } } } } } },
          },
        },
      });
      if (hold.status !== HoldState.ACTIVE || hold.expiresAt <= now || !hold.seatHoldItemsByHold.length ||
        hold.seatHoldItemsByHold.some(({ matchSeat, matchSection }) =>
          matchSeat ? matchSeat.status !== MatchSeatState.HELD : matchSection?.matchId !== hold.matchId)) {
        return { unavailable: true } as const;
      }
      if (hold.cartVersion !== null && body.cartVersion !== hold.cartVersion) throw BookingExceptions.cartChanged();
      if (hold.cartVersion !== null && persist && (!body.customerEmail || !body.customerPhone || body.customerPhone.replace(/\D/g, '').length < 8)) {
        throw BookingExceptions.cartContactRequired();
      }
      const reserved = hold.seatHoldItemsByHold.flatMap(({ matchSeatId, matchSectionId, matchSeat, matchSection, ticketTypeId }) => {
        const sectionId = matchSection?.sectionId ?? matchSeat?.seat.row.sectionId;
        const type = hold.cartVersion === null ? body.ticketTypeId : ticketTypeId;
        return sectionId && type ? [{ matchSeatId, matchSectionId, sectionId, ticketTypeId: type }] : [];
      });
      if (reserved.length !== hold.seatHoldItemsByHold.length) throw BookingExceptions.missingPrice();
      const key = (sectionId: string, ticketTypeId: string) => `${sectionId}/${ticketTypeId}`;
      const rates = new Map(reserved.map(({ sectionId, ticketTypeId }) => [key(sectionId, ticketTypeId), { sectionId, ticketTypeId }]));
      const prices = await tx.matchTicketPrice.findMany({
        where: { matchId: hold.matchId, OR: [...rates.values()] },
        select: { sectionId: true, ticketTypeId: true, price: true },
      });
      const byRate = new Map(prices.map(({ sectionId, ticketTypeId, price }) => [key(sectionId, ticketTypeId), price]));
      const lines = reserved.map((location) => {
        const unitPrice = byRate.get(key(location.sectionId, location.ticketTypeId));
        if (unitPrice === undefined || unitPrice < 0n) throw BookingExceptions.missingPrice();
        return { ...location, unitPrice };
      });
      const promotion = body.promotionCode
        ? await this.promotions.calculate(tx, body.promotionCode, hold.matchId, hold.userId, lines, now)
        : undefined;
      const subtotal = lines.reduce((sum, line) => sum + line.unitPrice, 0n);
      const total = subtotal - (promotion?.discounts.reduce((sum, amount) => sum + amount, 0n) ?? 0n);
      let expiresAt = hold.expiresAt;
      if (hold.cartVersion === null) {
        const settings = await tx.setting.findMany({ where: { key: 'payment.duration_seconds' }, select: { key: true, value: true } });
        const ttl = readBookingInteger(settings, 'payment.duration_seconds', 600, 86_400);
        expiresAt = new Date(Math.min(hold.expiresAt.getTime(), now.getTime() + ttl * 1000));
      }
      if (!persist) return { quote: { subtotal, total, expiresAt } } as const;
      if (hold.cartVersion !== null && body.expectedTotal !== total.toString()) throw BookingExceptions.cartPriceChanged();
      const order = await tx.order.create({
        data: {
          code: randomBytes(10).toString('hex').toUpperCase(), matchId: hold.matchId, holdId: hold.id,
          customerId: hold.userId, staffId: hold.createdBy, channel: hold.createdBy ? OrderChannel.COUNTER : OrderChannel.ONLINE,
          customerEmail: body.customerEmail ?? hold.user?.email, customerPhone: body.customerPhone ?? hold.user?.phone,
          customerName: body.customerName || undefined, invoiceDetails: body.invoiceDetails && { ...body.invoiceDetails },
          totalAmount: total, expiresAt,
          orderItemsByOrder: { createMany: { data: lines.map(({ matchSeatId, matchSectionId, unitPrice, ticketTypeId }, i) => ({
            matchSeatId, matchSectionId, unitPrice, ticketTypeId, discount: promotion?.discounts[i] ?? 0n,
          })) } },
        },
        select: orderSelect,
      });
      if (promotion) await tx.promotionUsage.create({
        data: { orderId: order.id, promotionId: promotion.promotionId, userId: hold.userId }, select: { id: true },
      });
      if (expiresAt < hold.expiresAt) {
        await tx.seatHold.update({ where: { id: hold.id }, data: { expiresAt }, select: { id: true } });
        const seats = lines.flatMap(({ matchSeatId }) => matchSeatId ? [matchSeatId] : []);
        if (seats.length) await tx.matchSeat.updateMany({ where: { id: { in: seats } }, data: { holdExpiresAt: expiresAt } });
      }
      return { order } as const;
    });
  }

  async cancel(id: string, actorId: string) {
    const where = (now: Date) => ({ id, OR: [{ customerId: actorId, staffId: null }, counterWorkScope(actorId, now)] });
    const location = await this.prisma.order.findFirst({ where: where(new Date()), select: { matchId: true } });
    if (!location) throw BookingExceptions.orderNotFound();
    const cancelled = await this.prisma.$transaction(async (tx) => {
      await lockBookingMatch(tx, location.matchId);
      const now = new Date();
      await expireMatchHolds(tx, location.matchId, now);
      const order = await tx.order.findFirst({ where: where(now), select: { status: true, holdId: true } });
      if (!order) throw BookingExceptions.orderNotFound();
      if (order.status === OrderState.CANCELLED) return true;
      if (order.status !== OrderState.PENDING_PAYMENT) return false;
      await releaseHolds(tx, [order.holdId], HoldState.RELEASED, now);
      return true;
    });
    if (!cancelled) throw BookingExceptions.orderInactive();
  }
}
