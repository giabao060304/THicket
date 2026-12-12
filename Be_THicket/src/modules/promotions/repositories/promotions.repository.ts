import { Injectable } from '@nestjs/common';
import { OrderState } from '../../../common/enums/booking.enums';
import type { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { escapeSearch } from '../../../common/utils/escape-search';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';

@Injectable()
export class PromotionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ search, active, cursor, limit }: ActiveCatalogPageDto) {
    const term = escapeSearch(search);
    return this.prisma.promotion.findMany({
      where: { active, id: cursor ? { gt: cursor } : undefined, code: term ? { contains: term, mode: 'insensitive' } : undefined },
      orderBy: { id: 'asc' }, take: limit + 1,
    });
  }

  get(id: string) { return this.prisma.promotion.findUnique({ where: { id } }); }
  create(data: Prisma.PromotionUncheckedCreateInput) { return this.prisma.promotion.create({ data }); }
  update(id: string, data: Prisma.PromotionUncheckedUpdateInput) { return this.prisma.promotion.update({ where: { id }, data }); }

  async lockByCode(tx: Prisma.TransactionClient, code: string) {
    const [row] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM promotions WHERE code = ${code} FOR UPDATE`;
    return row ? tx.promotion.findUnique({ where: { id: row.id } }) : null;
  }

  countUses(tx: Prisma.TransactionClient, promotionId: string, now: Date, userId?: string) {
    return tx.promotionUsage.count({ where: { promotionId, userId, order: { OR: [
      { status: OrderState.PENDING_PAYMENT, expiresAt: { gt: now } },
      { status: { in: [OrderState.CONFIRMED, OrderState.REFUND_PENDING, OrderState.PARTIALLY_REFUNDED] } },
    ] } } });
  }
}
