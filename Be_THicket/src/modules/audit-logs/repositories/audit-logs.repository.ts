import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import type { ListAuditLogsDto } from '../dtos/request/list-audit-logs.dto';

@Injectable()
export class AuditLogsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ limit, cursor, userId, actorId, action, entityType, entityId }: ListAuditLogsDto) {
    return this.prisma.auditLog.findMany({
      where: {
        actorId, action, entityType, entityId,
        OR: userId ? [{ actorId: userId }, { entityType: 'user', entityId: userId }] : undefined,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      cursor: cursor ? { id: cursor } : undefined,
      skip: cursor ? 1 : 0,
      take: limit + 1,
    });
  }

  findById(id: string) {
    return this.prisma.auditLog.findUnique({ where: { id } });
  }

  async append(tx: Prisma.TransactionClient | undefined, data: Prisma.AuditLogUncheckedCreateInput): Promise<void> {
    await (tx ?? this.prisma).auditLog.create({ data, select: { id: true } });
  }
}
