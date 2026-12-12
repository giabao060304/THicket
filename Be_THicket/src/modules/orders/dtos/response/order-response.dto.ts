import type { Prisma } from '../../../../generated/prisma/client';
import { PaymentState } from '../../../../common/enums/booking.enums';

export const orderSelect = {
  id: true, code: true, matchId: true, holdId: true, channel: true, totalAmount: true, status: true,
  customerEmail: true, customerPhone: true, createdAt: true, expiresAt: true,
  paymentsByOrder: {
    where: { status: { in: [PaymentState.PENDING, PaymentState.SUCCESS, PaymentState.REVIEW_REQUIRED] } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 1, select: { provider: true },
  },
  orderItemsByOrder: {
    select: { id: true, matchSeatId: true, ticketTypeId: true, unitPrice: true, discount: true },
    orderBy: { matchSeatId: 'asc' },
  },
} satisfies Prisma.OrderSelect;

export class OrderResponseDto {
  static from({ totalAmount, orderItemsByOrder, paymentsByOrder, ...order }: Prisma.OrderGetPayload<{ select: typeof orderSelect }>) {
    return { ...order, totalAmount: totalAmount.toString(), paymentProvider: paymentsByOrder[0]?.provider ?? null,
      items: orderItemsByOrder.map(({ unitPrice, discount, ...item }) =>
      ({ ...item, unitPrice: unitPrice.toString(), discount: discount.toString() })) };
  }
}

export class OrderQuoteResponseDto {
  static from(quote: { total: bigint; subtotal: bigint; expiresAt: Date }) {
    return { totalAmount: quote.total.toString(), subtotal: quote.subtotal.toString(),
      discount: (quote.subtotal - quote.total).toString(), expiresAt: quote.expiresAt };
  }
}
