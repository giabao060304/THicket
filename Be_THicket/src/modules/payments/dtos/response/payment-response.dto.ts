import type { Payment } from '../../../../generated/prisma/client';

export class PaymentResponseDto {
  static from({ id, orderId, amount, provider, providerOrderCode, checkoutUrl, qrCode, status, reviewReason, paidAt, createdAt }: Payment) {
    return {
      id, orderId, provider, amount: amount.toString(), providerOrderCode: providerOrderCode?.toString() ?? null,
      checkoutUrl, qrCode, status, reviewReason, paidAt, createdAt,
    };
  }
}
