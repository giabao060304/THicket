import { Injectable } from '@nestjs/common';
import { MatchSaleState, MatchSeatState, MatchState, OrderState, PaymentState, TicketState } from '../../../common/enums/booking.enums';
import { RefundAction, RefundState, SupportState } from '../../../common/enums/operations.enums';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { OPERATIONS_MANAGER_ROLES } from '../../../common/constants/system-roles';
import { lockBookingMatch, readBookingInteger } from '../../../common/utils/booking-inventory';
import { supportWorkScope } from '../../../common/utils/staff-access';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { NotificationsService } from '../../notifications/services/notifications.service';
import type { ChangeRefundDto, ListRefundsDto, RequestRefundDto } from '../dtos/request/refund.dto';
import { refundSelect } from '../dtos/response/refund-response.dto';

@Injectable()
export class RefundsRepository {
  constructor(
    private readonly prisma: PrismaService, private readonly audit: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  list(query: ListRefundsDto, owner?: string) {
    return this.prisma.refund.findMany({
      where: { order: owner ? { customerId: owner } : undefined, orderId: query.orderId, status: query.status,
        id: query.cursor ? { gt: query.cursor } : undefined },
      orderBy: { id: 'asc' }, take: query.limit + 1, select: refundSelect,
    });
  }

  async get(id: string, owner?: string) {
    const refund = await this.prisma.refund.findUnique({
      where: { id, order: owner ? { customerId: owner } : undefined }, select: refundSelect,
    });
    if (!refund) throw OperationsExceptions.refundNotFound();
    return refund;
  }

  async create(body: RequestRefundDto, actorId: string, behalf: boolean) {
    const where = (now: Date): Prisma.OrderWhereInput => ({ id: body.orderId, ...(behalf ? {
      OR: [
        { staffId: actorId, staff: { userRolesByUser: { some: { role: { code: { in: OPERATIONS_MANAGER_ROLES } } } } } },
        { supportRequestsByOrder: { some: { ...supportWorkScope(actorId, now),
          status: { in: [SupportState.OPEN, SupportState.IN_PROGRESS, SupportState.ESCALATED] },
        } } },
      ],
    } : { customerId: actorId }) });
    const location = await this.prisma.order.findFirst({ where: where(new Date()), select: { matchId: true } });
    if (!location) throw OperationsExceptions.refundNotFound();

    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, location.matchId);
      const now = new Date();
      const order = await tx.order.findFirst({
        where: where(now), select: {
          id: true, status: true, customerId: true, totalAmount: true,
          paymentsByOrder: { where: { status: PaymentState.SUCCESS }, select: { id: true, amount: true }, take: 2 },
        },
      });
      if (!order || ![OrderState.CONFIRMED, OrderState.PARTIALLY_REFUNDED].some((status) => status === order.status) ||
        (match.status !== MatchState.CANCELLED && match.kickoffAt <= now)) throw OperationsExceptions.refundIneligible();
      const [payment] = order.paymentsByOrder;
      if (!payment || order.paymentsByOrder.length !== 1) throw OperationsExceptions.refundIneligible();
      const ids = body.ticketIds?.map((id) => id.toLowerCase());
      const tickets = await tx.ticket.findMany({
        where: { ...(ids ? { id: { in: ids } } : { status: { not: TicketState.REFUNDED } }), orderItem: { orderId: order.id } },
        select: { id: true, status: true, orderItem: { select: { unitPrice: true, discount: true } } },
      });
      if (!tickets.length || (ids && tickets.length !== ids.length) ||
        tickets.some(({ status }) => status !== TicketState.ISSUED)) throw OperationsExceptions.refundIneligible();
      const settings = await tx.setting.findMany({ where: { key: 'refund.fee_percent' }, select: { key: true, value: true } });
      const fee = match.status === MatchState.CANCELLED ? 0 : readBookingInteger(settings, 'refund.fee_percent', 0, 100, 0);
      const lines = tickets.map(({ id, orderItem }) => {
        const net = orderItem.unitPrice - orderItem.discount;
        return { ticketId: id, amount: net - net * BigInt(fee) / 100n };
      });
      const amount = lines.reduce((sum, line) => sum + line.amount, 0n);
      const refunded = await tx.refund.aggregate({ _sum: { amount: true }, where: { paymentId: payment.id, status: RefundState.SUCCESS } });
      if (amount < 0n || amount + (refunded._sum.amount ?? 0n) > payment.amount) throw OperationsExceptions.refundAmountInvalid();
      const changed = await tx.ticket.updateMany({
        where: { id: { in: lines.map(({ ticketId }) => ticketId) }, status: TicketState.ISSUED }, data: { status: TicketState.SUSPENDED },
      });
      if (changed.count !== lines.length) throw OperationsExceptions.refundIneligible();
      await tx.order.update({ where: { id: order.id }, data: { status: OrderState.REFUND_PENDING }, select: { id: true } });
      const refund = await tx.refund.create({
        data: { orderId: order.id, paymentId: payment.id, requestedBy: actorId, amount, reason: body.reason,
          refundItemsByRefund: { createMany: { data: lines } } }, select: refundSelect,
      });
      await this.audit.record(tx, { actorId, action: 'REFUND_REQUESTED', entityType: 'refund', entityId: refund.id,
        details: { orderId: order.id, amount: amount.toString(), feePercent: fee } });
      return refund;
    });
  }

  async transition(id: string, body: ChangeRefundDto, actorId: string) {
    const location = await this.prisma.refund.findUnique({ where: { id }, select: { order: { select: { matchId: true } } } });
    if (!location) throw OperationsExceptions.refundNotFound();
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, location.order.matchId);
      const now = new Date();
      const refund = await tx.refund.findUniqueOrThrow({ where: { id }, select: {
        ...refundSelect, order: { select: { customerId: true, status: true } },
        payment: { select: { amount: true, status: true } },
      } });
      if (refund.status === RefundState.SUCCESS && body.action === RefundAction.CONFIRM &&
        body.amount !== undefined && BigInt(body.amount) === refund.amount &&
        (body.providerReference ?? null) === refund.providerReference) return refund;
      if (refund.requestedBy === actorId && (body.action === RefundAction.APPROVE || body.action === RefundAction.CONFIRM)) {
        throw OperationsExceptions.refundStateInvalid();
      }
      const next = this.nextState(refund.status, body);
      if (refund.order.status !== OrderState.REFUND_PENDING || refund.payment.status !== PaymentState.SUCCESS) {
        throw OperationsExceptions.refundStateInvalid();
      }
      const ids = refund.refundItemsByRefund.map(({ ticketId }) => ticketId);
      if (next === RefundState.SUCCESS) {
        if (body.amount === undefined || BigInt(body.amount) !== refund.amount ||
          (refund.amount > 0n && !body.providerReference)) throw OperationsExceptions.refundReferenceRequired();
        const prior = await tx.refund.aggregate({ _sum: { amount: true }, where: { paymentId: refund.paymentId, status: RefundState.SUCCESS } });
        if ((prior._sum.amount ?? 0n) + refund.amount > refund.payment.amount) throw OperationsExceptions.refundAmountInvalid();
        const updated = await tx.ticket.updateMany({
          where: { id: { in: ids }, status: TicketState.SUSPENDED }, data: { status: TicketState.REFUNDED },
        });
        if (updated.count !== ids.length) throw OperationsExceptions.refundIneligible();
        const selling = match.status === MatchState.PUBLISHED && match.stadium.active &&
          [MatchSaleState.OPEN, MatchSaleState.ON_SALE].some((status) => status === match.saleStatus) &&
          match.saleStartAt && match.saleStartAt <= now && match.saleEndAt && match.saleEndAt > now && match.kickoffAt > now;
        const locations = await tx.ticket.findMany({ where: { id: { in: ids } }, select: { matchSeatId: true } });
        await tx.matchSeat.updateMany({
          where: { id: { in: locations.flatMap(({ matchSeatId }) => matchSeatId ? [matchSeatId] : []) }, status: MatchSeatState.SOLD },
          data: { status: selling ? MatchSeatState.AVAILABLE : MatchSeatState.LOCKED },
        });
      } else if (next === RefundState.REJECTED) {
        const updated = await tx.ticket.updateMany({
          where: { id: { in: ids }, status: TicketState.SUSPENDED }, data: { status: TicketState.ISSUED },
        });
        if (updated.count !== ids.length) throw OperationsExceptions.refundIneligible();
      }

      const updated = await tx.refund.update({ where: { id }, data: {
        status: next, approvedBy: next === RefundState.APPROVED ? actorId : undefined,
        providerReference: next === RefundState.SUCCESS ? body.providerReference ?? null : undefined,
        completedAt: next === RefundState.SUCCESS ? now : undefined,
        resolutionNote: body.note,
      }, select: refundSelect });
      if (next === RefundState.SUCCESS || next === RefundState.REJECTED) {
        const last = await tx.ticket.count({ where: { orderItem: { orderId: refund.orderId }, status: { not: TicketState.REFUNDED } } });
        const prior = await tx.refund.count({ where: { orderId: refund.orderId, status: RefundState.SUCCESS } });
        await tx.order.update({ where: { id: refund.orderId }, select: { id: true }, data: {
          status: !last ? OrderState.REFUNDED : prior ? OrderState.PARTIALLY_REFUNDED : OrderState.CONFIRMED,
        } });
      }
      await this.audit.record(tx, { actorId, action: 'REFUND_' + next, entityType: 'refund', entityId: id,
        details: { before: refund.status, after: next, amount: refund.amount.toString() } });
      if (refund.order.customerId) {
        await this.notifications.enqueue(tx, {
          userId: refund.order.customerId, key: 'refund:' + id + ':' + next, email: true,
          title: 'Yêu cầu hoàn tiền', body: 'Trạng thái hoàn tiền của bạn đã được cập nhật: ' + next,
        });
      }
      return updated;
    });
  }

  private nextState(from: string, body: ChangeRefundDto): RefundState {
    if (body.action === RefundAction.APPROVE && from === RefundState.PENDING) return RefundState.APPROVED;
    if (body.action === RefundAction.START && (from === RefundState.APPROVED || from === RefundState.FAILED)) return RefundState.PROCESSING;
    if (body.action === RefundAction.CONFIRM && from === RefundState.PROCESSING) return RefundState.SUCCESS;
    if (body.note?.trim()) {
      if (body.action === RefundAction.FAIL && from === RefundState.PROCESSING) return RefundState.FAILED;
      if (body.action === RefundAction.REJECT && from === RefundState.PENDING) return RefundState.REJECTED;
    }
    throw OperationsExceptions.refundStateInvalid();
  }
}
