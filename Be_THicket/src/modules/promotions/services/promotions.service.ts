import { Injectable } from '@nestjs/common';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { DiscountType } from '../../../common/enums/booking.enums';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { Prisma } from '../../../generated/prisma/client';
import type { PromotionDto } from '../dtos/request/promotion.dto';
import { PromotionsRepository } from '../repositories/promotions.repository';

interface PromotionLine { sectionId: string; ticketTypeId: string; unitPrice: bigint }

@Injectable()
export class PromotionsService {
  constructor(private readonly repository: PromotionsRepository) {}

  async list(query: ActiveCatalogPageDto) { return toCursorPage(await this.repository.list(query), query.limit); }

  async get(id: string) {
    const result = await this.repository.get(id);
    if (!result) throw BookingExceptions.promotionNotFound();
    return result;
  }

  create(body: PromotionDto) { return this.repository.create(this.toData(body)).catch((e: unknown) => this.handle(e)); }
  update(id: string, body: PromotionDto) { return this.repository.update(id, this.toData(body)).catch((e: unknown) => this.handle(e)); }
  setActive(id: string, active: boolean) { return this.repository.update(id, { active }).catch((e: unknown) => this.handle(e)); }

  async calculate(
    tx: Prisma.TransactionClient, code: string, matchId: string, userId: string | null,
    lines: PromotionLine[], now: Date,
  ) {
    const promo = await this.repository.lockByCode(tx, code);
    if (!promo || !promo.active || promo.startsAt > now || promo.endsAt <= now ||
      (promo.matchId && promo.matchId !== matchId)) throw BookingExceptions.promotionUnavailable();
    const eligible = lines.map((line) => (
      (!promo.sectionId || promo.sectionId === line.sectionId) &&
      (!promo.ticketTypeId || promo.ticketTypeId === line.ticketTypeId)
    ) ? line.unitPrice : 0n);
    const gross = eligible.reduce((sum, price) => sum + price, 0n);
    if (!gross || (promo.minAmount !== null && gross < promo.minAmount)) throw BookingExceptions.promotionUnavailable();
    if (promo.maxUses !== null && await this.repository.countUses(tx, promo.id, now) >= promo.maxUses) {
      throw BookingExceptions.promotionUnavailable();
    }
    if (promo.maxUsesPerUser !== null && (!userId ||
      await this.repository.countUses(tx, promo.id, now, userId) >= promo.maxUsesPerUser)) {
      throw BookingExceptions.promotionUnavailable();
    }
    let remaining = promo.discountType === DiscountType.PERCENT ? gross * promo.value / 100n : promo.value;
    if (promo.maxDiscount !== null && remaining > promo.maxDiscount) remaining = promo.maxDiscount;
    if (remaining > gross) remaining = gross;
    let basis = gross;
    const discounts = eligible.map((amount) => {
      if (!basis || !amount) return 0n;
      const discount = remaining * amount / basis;
      basis -= amount;
      remaining -= discount;
      return discount;
    });
    return { promotionId: promo.id, discounts };
  }

  private toData({ startsAt, endsAt, value, minAmount, maxDiscount, ...body }: PromotionDto) {
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    const amount = BigInt(value);
    if (start >= end || (body.discountType === DiscountType.PERCENT && amount > 100n) ||
      (body.maxUses && body.maxUsesPerUser && body.maxUsesPerUser > body.maxUses)) {
      throw BookingExceptions.invalidPromotion();
    }
    return {
      ...body, startsAt: start, endsAt: end, value: amount,
      minAmount: minAmount == null ? null : BigInt(minAmount), maxDiscount: maxDiscount == null ? null : BigInt(maxDiscount),
    };
  }

  private handle(error: unknown): never {
    if (isPrismaError(error, 'P2002')) throw BookingExceptions.duplicatePromotion();
    if (isPrismaError(error, 'P2025')) throw BookingExceptions.promotionNotFound();
    if (isPrismaError(error, 'P2003')) throw BookingExceptions.invalidPromotion();
    throw error;
  }
}
