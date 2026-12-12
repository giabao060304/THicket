import { Injectable, Logger } from '@nestjs/common';
import { getRequestId } from '../../../common/middleware/request-id.middleware';
import { toCursorPage } from '../../../common/utils/cursor-page';
import type { Prisma } from '../../../generated/prisma/client';
import type { ListAuditLogsDto } from '../dtos/request/list-audit-logs.dto';
import { AuditLogsRepository } from '../repositories/audit-logs.repository';
import { AuditLogExceptions } from '../../../common/exceptions/audit-logs.exceptions';

interface AuditEvent {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  result?: 'SUCCESS' | 'FAILURE';
  details?: Prisma.InputJsonObject;
}

@Injectable()
export class AuditLogsService {
  private readonly logger = new Logger(AuditLogsService.name);
  constructor(private readonly repository: AuditLogsRepository) {}

  async list(query: ListAuditLogsDto) {
    return toCursorPage(await this.repository.list(query), query.limit);
  }

  async get(id: string) {
    const entry = await this.repository.findById(id);
    if (!entry) throw AuditLogExceptions.entryNotFound();
    return entry;
  }

  async record(tx: Prisma.TransactionClient | undefined, event: AuditEvent): Promise<void> {
    const { result, details, ...fields } = event;
    const correlationId = getRequestId();
    try {
      await this.repository.append(tx, {
        ...fields,
        details: { ...details, result: result ?? 'SUCCESS', ...(correlationId ? { correlationId } : {}) },
      });
    } catch (error) {
      this.logger.error(`Audit write failed for ${event.action} (${correlationId ?? 'no request ID'}).`);
      throw error;
    }
  }
}
