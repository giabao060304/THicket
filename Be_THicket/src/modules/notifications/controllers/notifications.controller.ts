import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { SendNotificationDto } from '../dtos/request/send-notification.dto';
import { NotificationsService } from '../services/notifications.service';

@Controller('notifications')
@UsePipes(RequestValidationPipe)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @UseGuards(AccessTokenGuard)
  list(@Query() query: CursorPageDto, @Req() request: AuthenticatedRequest) {
    return this.service.list(request.actorId, query);
  }

  @Patch('read-all')
  @UseGuards(AccessTokenGuard)
  markAll(@Req() request: AuthenticatedRequest) { return this.service.mark(request.actorId); }

  @Patch(':id/read')
  @UseGuards(AccessTokenGuard)
  mark(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.mark(request.actorId, id);
  }

  @Post()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['notifications:write'])
  send(@Body() body: SendNotificationDto) { return this.service.send(body); }

  @Get('failed')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['notifications:write'])
  failed(@Query() query: CursorPageDto) { return this.service.failed(query); }

  @Post(':id/retry')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['notifications:write'])
  retry(@Param('id', ParseUUIDPipe) id: string) { return this.service.retry(id); }
}
