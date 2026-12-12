import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { HoldState, MatchSeatState, MatchState, OrderChannel, OrderState, PaymentProvider, PaymentReviewReason, PaymentState } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { expireMatchHolds, lockBookingMatch, requireTicketSalesAssignment } from '../../../common/utils/booking-inventory';
import { checkoutTransaction } from '../../../common/utils/checkout-transaction';
import { PrismaService } from '../../../database/prisma.service';
import type { Payment, Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { NotificationsService } from '../../notifications/services/notifications.service';
import { TicketsService } from '../../tickets/services/tickets.service';
import type { ListPaymentsDto } from '../dtos/request/payment.dto';
import { transferContent } from '../transfer-content';

interface Receipt {
  orderCode: bigint;
  paymentLinkId: string;
  amount: bigint;
  currency: string;
  eventKey: string;
  paid: boolean;
  reconciliation?: boolean;
  forceReview?: PaymentReviewReason;
}

const saleOrderInclude = { orderItemsByOrder: { select: { id: true, matchSeatId: true, matchSectionId: true } },
  hold: { select: { status: true, expiresAt: true } } } satisfies Prisma.OrderInclude;
type SaleOrder = Prisma.OrderGetPayload<{ include: typeof saleOrderInclude }>;

@Injectable()
export class PaymentsRepository {
  constructor(
    private readonly prisma: PrismaService, private readonly tickets: TicketsService, private readonly audit: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  list({ provider, status, orderId, cursor, limit }: ListPaymentsDto) {
    return this.prisma.payment.findMany({
      where: { provider, status, orderId, id: cursor ? { gt: cursor } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  get(id: string) { return this.prisma.payment.findUnique({ where: { id } }); }

  reservePayos(orderId: string, actorId: string) {
    return this.reserveOnline(orderId, actorId, PaymentProvider.PAYOS, () => ({
      providerOrderCode: BigInt(randomInt(1_000_000_000, 100_000_000_000)),
    }));
  }

  reserveBankTransfer(orderId: string, actorId: string, buildQr: (amount: bigint, orderCode: string) => string) {
    return this.reserveOnline(orderId, actorId, PaymentProvider.BANK_TRANSFER, ({ totalAmount, code }) => ({
      qrCode: buildQr(totalAmount, code),
    }));
  }

  private async reserveOnline(
    orderId: string, actorId: string, provider: PaymentProvider.PAYOS | PaymentProvider.BANK_TRANSFER,
    providerData: (order: SaleOrder) => Pick<Prisma.PaymentUncheckedCreateInput, 'providerOrderCode' | 'qrCode'>,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: actorId, staffId: null }, select: { matchId: true },
    });
    if (!order) throw BookingExceptions.orderNotFound();
    const reservation = await checkoutTransaction(this.prisma, async (tx) => {
      const match = await lockBookingMatch(tx, order.matchId);
      const now = new Date();
      await expireMatchHolds(tx, order.matchId, now);
      const current = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: saleOrderInclude });
      if (current.totalAmount <= 0n || current.channel !== OrderChannel.ONLINE) throw BookingExceptions.incompatiblePayment();
      if (!this.canConfirm(current, match.status, now)) return null;
      const existing = await tx.payment.findFirst({
        where: { orderId, provider: { in: [PaymentProvider.PAYOS, PaymentProvider.BANK_TRANSFER] },
          status: { in: [PaymentState.PENDING, PaymentState.REVIEW_REQUIRED] } },
        orderBy: { createdAt: 'desc' },
      });
      if (existing && existing.provider !== provider) throw BookingExceptions.incompatiblePayment();
      const payment = existing ?? await tx.payment.create({
        data: { orderId, provider, amount: current.totalAmount, ...providerData(current) },
      });
      return { payment, orderCode: current.code, expiresAt: current.expiresAt };
    });
    if (!reservation) throw BookingExceptions.orderInactive();
    return reservation;
  }

  storeLink(id: string, link: { id: string; checkoutUrl: string; qrCode: string | null }) {
    return this.prisma.payment.update({
      where: { id, OR: [{ providerReference: null }, { providerReference: link.id }] },
      data: { providerReference: link.id, checkoutUrl: link.checkoutUrl, qrCode: link.qrCode },
    });
  }

  async recordReceipt(receipt: Receipt) {
    const candidate = await this.prisma.payment.findUnique({
      where: { providerOrderCode: receipt.orderCode },
      select: { id: true, order: { select: { matchId: true } } },
    });
    if (!candidate) return { outcome: 'IGNORED' };

    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, candidate.order.matchId);
      const now = new Date();
      const event = await tx.paymentWebhookEvent.createMany({
        data: [{
          provider: PaymentProvider.PAYOS, eventKey: receipt.eventKey, payload: { paymentId: candidate.id },
        }], skipDuplicates: true,
      });
      if (!event.count) return { outcome: 'DUPLICATE' };
      await expireMatchHolds(tx, match.id, now);
      const payment = await tx.payment.findUniqueOrThrow({
        where: { id: candidate.id }, include: { order: { include: saleOrderInclude } },
      });
      let outcome = 'IGNORED';
      if (receipt.paid) {
        const mismatch = payment.providerReference && payment.providerReference !== receipt.paymentLinkId;
        if (payment.status === PaymentState.SUCCESS) {
          outcome = 'ALREADY_CONFIRMED';
        } else if (mismatch) {
          outcome = await this.review(tx, payment.id, PaymentReviewReason.LINK_MISMATCH);
        } else if (receipt.forceReview) {
          outcome = await this.review(tx, payment.id, receipt.forceReview);
        } else if (receipt.amount !== payment.amount || receipt.amount !== payment.order.totalAmount || receipt.currency !== 'VND') {
          outcome = await this.review(tx, payment.id, PaymentReviewReason.AMOUNT_MISMATCH);
        } else if (payment.status === PaymentState.CANCELLED || payment.reviewReason === PaymentReviewReason.LATE_ORDER ||
          !this.canConfirm(payment.order, match.status, now)) {
          outcome = await this.review(tx, payment.id, PaymentReviewReason.LATE_ORDER);
        } else if (payment.status === PaymentState.REVIEW_REQUIRED && !receipt.reconciliation) {
          outcome = 'REVIEW_REQUIRED';
        } else {
          await tx.payment.update({ where: { id: payment.id }, data: { providerReference: receipt.paymentLinkId } });
          outcome = await this.confirm(tx, payment, payment.order, now, null);
        }
      }
      await tx.paymentWebhookEvent.update({
        where: { provider_eventKey: { provider: PaymentProvider.PAYOS, eventKey: receipt.eventKey } },
        data: { processedAt: now, payload: {
          paymentId: payment.id, amount: receipt.amount.toString(), currency: receipt.currency, outcome,
        } },
      });
      return { outcome };
    });
  }

  cancelProviderAttempt(id: string) {
    return this.prisma.payment.updateMany({
      where: { id, status: PaymentState.PENDING }, data: { status: PaymentState.CANCELLED },
    });
  }

  async confirmBankTransfer(id: string, actorId: string, amount: bigint, content: string, reference: string) {
    const candidate = await this.prisma.payment.findUnique({
      where: { id, provider: PaymentProvider.BANK_TRANSFER },
      select: { order: { select: { matchId: true } } },
    });
    if (!candidate) throw BookingExceptions.paymentNotFound();
    return this.prisma.$transaction(async (tx) => {
      const match = await lockBookingMatch(tx, candidate.order.matchId);
      const now = new Date();
      await expireMatchHolds(tx, match.id, now);
      const payment = await tx.payment.findUniqueOrThrow({ where: { id }, include: { order: { include: saleOrderInclude } } });
      if (payment.amount !== amount || payment.order.totalAmount !== amount) throw BookingExceptions.paymentAmountMismatch();
      if (content !== transferContent(payment.order.code)) throw BookingExceptions.transferContentMismatch();
      if (payment.providerReference && reference !== payment.providerReference) throw BookingExceptions.incompatiblePayment();
      if (payment.providerReference === reference && (payment.status === PaymentState.SUCCESS || payment.status === PaymentState.REVIEW_REQUIRED)) {
        return payment;
      }
      await tx.payment.update({ where: { id }, data: { providerReference: reference } });
      if (payment.status === PaymentState.CANCELLED || !this.canConfirm(payment.order, match.status, now)) {
        await this.review(tx, id, PaymentReviewReason.LATE_ORDER);
        await this.audit.record(tx, { actorId, action: 'BANK_TRANSFER_REVIEW_REQUIRED', entityType: 'order',
          entityId: payment.orderId, details: { paymentId: id, amount: amount.toString(), reason: PaymentReviewReason.LATE_ORDER } });
      } else {
        await this.confirm(tx, payment, payment.order, now, actorId);
      }
      return tx.payment.findUniqueOrThrow({ where: { id } });
    });
  }

  async payDirect(orderId: string, actorId: string, amount: bigint, counter: boolean) {
    const ownership = counter ? { staffId: actorId } : { customerId: actorId, staffId: null };
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, ...ownership }, select: { matchId: true },
    });
    if (!order) throw BookingExceptions.orderNotFound();
    const result = await checkoutTransaction(this.prisma, async (tx) => {
      const match = await lockBookingMatch(tx, order.matchId);
      const now = new Date();
      await expireMatchHolds(tx, match.id, now);
      if (counter) await requireTicketSalesAssignment(tx, actorId, match.id, now);
      const current = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: saleOrderInclude });
      const provider = counter ? PaymentProvider.CASH : PaymentProvider.INTERNAL;
      if ((counter && current.channel !== OrderChannel.COUNTER) || (!counter && current.totalAmount !== 0n)) {
        throw BookingExceptions.incompatiblePayment();
      }
      if (amount !== current.totalAmount) throw BookingExceptions.paymentAmountMismatch();
      const existing = await tx.payment.findFirst({ where: { orderId, provider, status: PaymentState.SUCCESS } });
      if (existing) return existing;
      if (!this.canConfirm(current, match.status, now)) return null;
      const payment = await tx.payment.create({ data: { orderId, provider, amount } });
      await this.confirm(tx, payment, current, now, actorId);
      return tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    });
    if (!result) throw BookingExceptions.orderInactive();
    return result;
  }

  private canConfirm(order: SaleOrder, matchStatus: string, now: Date) {
    return matchStatus === MatchState.PUBLISHED &&
      order.status === OrderState.PENDING_PAYMENT && order.expiresAt > now &&
      order.hold.status === HoldState.ACTIVE && order.hold.expiresAt > now && order.orderItemsByOrder.length > 0;
  }

  private async review(tx: Prisma.TransactionClient, id: string, reviewReason: PaymentReviewReason) {
    await tx.payment.update({ where: { id }, data: { status: PaymentState.REVIEW_REQUIRED, reviewReason } });
    return 'REVIEW_REQUIRED';
  }

  private async confirm(tx: Prisma.TransactionClient, payment: Payment, order: SaleOrder, now: Date, actorId: string | null) {
    const seats = order.orderItemsByOrder.flatMap(({ matchSeatId }) => matchSeatId ? [matchSeatId] : []);
    if (seats.length) {
      const updated = await tx.matchSeat.updateMany({
        where: { id: { in: seats }, matchId: order.matchId, status: MatchSeatState.HELD,
          seatHoldItemsByMatchSeat: { some: { holdId: order.holdId, releasedAt: null } } },
        data: { status: MatchSeatState.SOLD, holdExpiresAt: null },
      });
      if (updated.count !== seats.length) throw BookingExceptions.seatsUnavailable();
    }
    const zones = new Map<string, number>();
    for (const { matchSectionId } of order.orderItemsByOrder) {
      if (matchSectionId) zones.set(matchSectionId, (zones.get(matchSectionId) ?? 0) + 1);
    }
    if (zones.size) {
      const holds = await tx.seatHoldItem.groupBy({
        by: ['matchSectionId'], where: { holdId: order.holdId, releasedAt: null, matchSection: { matchId: order.matchId } },
        _count: { _all: true },
      });
      if (holds.length !== zones.size || holds.some((entry) => !entry.matchSectionId || zones.get(entry.matchSectionId) !== entry._count._all)) {
        throw BookingExceptions.zoneUnavailable();
      }
    }
    await this.tickets.issue(tx, order.orderItemsByOrder);
    await tx.payment.update({ where: { id: payment.id }, data: { status: PaymentState.SUCCESS, paidAt: now, reviewReason: null } });
    await tx.order.update({ where: { id: order.id }, data: { status: OrderState.CONFIRMED } });
    await tx.seatHold.update({ where: { id: order.holdId }, data: { status: HoldState.CONSUMED } });
    await tx.seatHoldItem.updateMany({ where: { holdId: order.holdId, releasedAt: null }, data: { releasedAt: now } });
    await this.audit.record(tx, {
      actorId, action: 'PAYMENT_CONFIRMED', entityType: 'order', entityId: order.id,
      details: { provider: payment.provider, amount: payment.amount.toString() },
    });
    if (order.customerId) {
      await this.notifications.enqueue(tx, {
        userId: order.customerId, key: 'order:confirmed:' + order.id, email: true,
        title: 'Đã xác nhận đơn vé', body: 'Vé cho đơn ' + order.code + ' đã sẵn sàng trong mục Vé của bạn.',
      });
    }
    return 'CONFIRMED';
  }
}
