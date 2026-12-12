import { Controller, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, StreamableFile, UseGuards, UsePipes } from '@nestjs/common';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { TicketResponseDto } from '../dtos/response/ticket-response.dto';
import { ListTicketsDto } from '../dtos/request/list-tickets.dto';
import { TicketsService } from '../services/tickets.service';

@Controller('tickets')
@UsePipes(RequestValidationPipe)
export class TicketsController {
  constructor(private readonly service: TicketsService) {}

  @Get()
  @UseGuards(AccessTokenGuard)
  async list(@Query() query: ListTicketsDto, @Req() request: AuthenticatedRequest) {
    const { items, nextCursor } = await this.service.list(request.actorId, query);
    return { items: items.map(TicketResponseDto.from), nextCursor };
  }

  @Get('counter/me')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['sales:counter'])
  async listCounter(@Query() query: ListTicketsDto, @Req() request: AuthenticatedRequest) {
    const { items, nextCursor } = await this.service.listCounter(request.actorId, query);
    return { items: items.map(TicketResponseDto.from), nextCursor };
  }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  async get(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return TicketResponseDto.from(await this.service.get(id, request.actorId));
  }

  @Get(':id/qr')
  @UseGuards(AccessTokenGuard)
  @Header('Cache-Control', 'private, no-store')
  qr(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.qr(id, request.actorId);
  }

  @Get(':id/pdf')
  @UseGuards(AccessTokenGuard)
  @Header('Cache-Control', 'private, no-store')
  async pdf(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return new StreamableFile(await this.service.pdf(id, request.actorId), {
      type: 'application/pdf', disposition: `attachment; filename="THicket-${id}.pdf"`,
    });
  }

  @Post(':id/email')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  email(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.email(id, request.actorId);
  }
}
