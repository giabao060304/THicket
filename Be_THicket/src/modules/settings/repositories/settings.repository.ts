import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { settingDefinitions } from '../setting-definitions';

@Injectable()
export class SettingsRepository {
  constructor(private readonly prisma: PrismaService, private readonly auditLogs: AuditLogsService) {}

  list(limit: number, cursor?: string) {
    return this.prisma.setting.findMany({
      where: { id: cursor ? { gt: cursor } : undefined, key: { in: [...settingDefinitions.keys()] } },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
  }

  findByKey(key: string) {
    return this.prisma.setting.findUnique({ where: { key } });
  }

  save(key: string, value: Prisma.JsonValue, actorId: string, action = 'SETTING_SAVED') {
    return this.prisma.$transaction(async (tx) => {
      await this.lockKey(tx, key);
      const previous = await tx.setting.findUnique({ where: { key }, select: { value: true } });
      const data = { value: value === null ? Prisma.JsonNull : value, updatedBy: actorId };
      const setting = await tx.setting.upsert({
        where: { key },
        create: { key, ...data },
        update: data,
      });
      await this.auditLogs.record(tx, {
        actorId,
        action,
        entityType: 'setting',
        entityId: setting.id,
        details: {
          key,
          before: previous && settingDefinitions.get(key)?.validate(previous.value) ? previous.value : null,
          after: setting.value,
        },
      });
      return setting;
    });
  }

  remove(key: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockKey(tx, key);
      const setting = await tx.setting.delete({ where: { key }, select: { id: true, value: true } });
      await this.auditLogs.record(tx, {
        actorId,
        action: 'SETTING_DELETED',
        entityType: 'setting',
        entityId: setting.id,
        details: {
          key,
          ...(settingDefinitions.get(key)?.validate(setting.value) ? { before: setting.value, after: null } : {}),
        },
      });
    });
  }

  private async lockKey(tx: Prisma.TransactionClient, key: string): Promise<void> {
    await tx.$queryRaw`SELECT true FROM pg_advisory_xact_lock(hashtext(${'settings:' + key}))`;
  }
}
