import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { ListAuditLogsDto } from '../dtos/request/list-audit-logs.dto';
import { AuditLogResponseDto } from '../dtos/response/audit-log-response.dto';
import { AuditLogsService } from '../services/audit-logs.service';

@Controller('audit-logs')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['audit-logs:read'])
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  async list(@Query() query: ListAuditLogsDto) {
    const { items, nextCursor } = await this.auditLogs.list(query);
    return { items: items.map(AuditLogResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return AuditLogResponseDto.from(await this.auditLogs.get(id));
  }
}
