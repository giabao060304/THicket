import type { AuditLog } from '../../../../generated/prisma/client';

export class AuditLogResponseDto {
  static from({ id, actorId, action, entityType, entityId, details, createdAt }: AuditLog) {
    return { id, actorId, action, entityType, entityId, details, createdAt };
  }
}
