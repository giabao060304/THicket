import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { AssignSupportDto, CreateSupportDto, ListSupportDto, SupportMessageDto, SupportStatusDto } from '../dtos/request/support.dto';
import { SupportService } from '../services/support.service';

@Controller('support')
@UsePipes(RequestValidationPipe)
export class SupportController {
  constructor(private readonly service: SupportService) {}

  @Get()
  @UseGuards(AccessTokenGuard)
  list(@Query() query: ListSupportDto, @Req() request: AuthenticatedRequest) { return this.service.list(query, request.actorId); }

  @Get('assigned')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:work'])
  assigned(@Query() query: ListSupportDto, @Req() request: AuthenticatedRequest) { return this.service.list(query, request.actorId, true); }

  @Get('queue')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:manage'])
  queue(@Query() query: ListSupportDto) { return this.service.list(query); }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  get(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) { return this.service.get(id, request.actorId); }

  @Get(':id/messages')
  @UseGuards(AccessTokenGuard)
  messages(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto, @Req() request: AuthenticatedRequest) {
    return this.service.messages(id, query, request.actorId);
  }

  @Get(':id/admin/messages')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:manage'])
  managerMessages(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    return this.service.messages(id, query);
  }

  @Get(':id/order')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:work'])
  assignedOrder(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.order(id, request.actorId);
  }

  @Get(':id/admin/order')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:manage'])
  managerOrder(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.order(id);
  }

  @Post()
  @UseGuards(AccessTokenGuard)
  create(@Body() body: CreateSupportDto, @Req() request: AuthenticatedRequest) { return this.service.create(body, request.actorId); }

  @Post(':id/messages')
  @UseGuards(AccessTokenGuard)
  message(@Param('id', ParseUUIDPipe) id: string, @Body() body: SupportMessageDto, @Req() request: AuthenticatedRequest) {
    return this.service.message(id, request.actorId, body.body);
  }

  @Post(':id/reopen')
  @UseGuards(AccessTokenGuard)
  reopen(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.reopen(id, request.actorId);
  }

  @Post(':id/tickets/:ticketId/email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:work'])
  resendTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.resendTicket(id, ticketId, request.actorId);
  }

  @Patch(':id/assignee')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:manage'])
  assign(@Param('id', ParseUUIDPipe) id: string, @Body() body: AssignSupportDto, @Req() request: AuthenticatedRequest) {
    return this.service.assign(id, body.userId, request.actorId);
  }

  @Patch(':id/status')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:work'])
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: SupportStatusDto, @Req() request: AuthenticatedRequest) {
    return this.service.update(id, request.actorId, body);
  }

  @Patch(':id/admin/status')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:manage'])
  managerUpdate(@Param('id', ParseUUIDPipe) id: string, @Body() body: SupportStatusDto, @Req() request: AuthenticatedRequest) {
    return this.service.update(id, request.actorId, body, true);
  }
}
