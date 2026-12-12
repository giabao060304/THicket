import type { Prisma } from '../../../../generated/prisma/client';

export const refundSelect = {
  id: true, orderId: true, paymentId: true, requestedBy: true, approvedBy: true, amount: true,
  status: true, reason: true, resolutionNote: true, providerReference: true, createdAt: true, completedAt: true,
  refundItemsByRefund: { select: { ticketId: true, amount: true }, orderBy: { ticketId: 'asc' } },
} satisfies Prisma.RefundSelect;

export class RefundResponseDto {
  static from({ amount, refundItemsByRefund, ...value }: Prisma.RefundGetPayload<{ select: typeof refundSelect }>) {
    return { ...value, amount: amount.toString(), items: refundItemsByRefund.map((item) =>
      ({ ticketId: item.ticketId, amount: item.amount.toString() })) };
  }
}
