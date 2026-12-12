import type { Promotion } from '../../../../generated/prisma/client';

export class PromotionResponseDto {
  static from({ value, minAmount, maxDiscount, ...promotion }: Promotion) {
    return { ...promotion, value: value.toString(), minAmount: minAmount?.toString() ?? null,
      maxDiscount: maxDiscount?.toString() ?? null };
  }
}
