import { NotFoundException } from '@nestjs/common';

export const AuditLogExceptions = {
  entryNotFound: () => new NotFoundException('Audit entry not found.'),
};
