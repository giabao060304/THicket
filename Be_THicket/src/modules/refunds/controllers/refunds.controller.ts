import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { ChangeRefundDto, ListRefundsDto, RequestRefundDto } from '../dtos/request/refund.dto';
import { RefundResponseDto } from '../dtos/response/refund-response.dto';
import { RefundsService } from '../services/refunds.service';

@Controller('refunds')
@UsePipes(RequestValidationPipe)
export class RefundsController {
  constructor(private readonly service: RefundsService) {}

  @Get()
  @UseGuards(AccessTokenGuard)
  async list(@Query() query: ListRefundsDto, @Req() request: AuthenticatedRequest) {
    const { items, nextCursor } = await this.service.list(query, request.actorId);
    return { items: items.map(RefundResponseDto.from), nextCursor };
  }

  @Get('admin')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['refunds:read', 'refunds:manage'])
  async admin(@Query() query: ListRefundsDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(RefundResponseDto.from), nextCursor };
  }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  async get(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return RefundResponseDto.from(await this.service.get(id, request.actorId));
  }

  @Post()
  @UseGuards(AccessTokenGuard)
  async create(@Body() body: RequestRefundDto, @Req() request: AuthenticatedRequest) {
    return RefundResponseDto.from(await this.service.create(body, request.actorId));
  }

  @Post('on-behalf')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['refunds:request-on-behalf'])
  async behalf(@Body() body: RequestRefundDto, @Req() request: AuthenticatedRequest) {
    return RefundResponseDto.from(await this.service.create(body, request.actorId, true));
  }

  @Patch(':id/status')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['refunds:manage'])
  async transition(@Param('id', ParseUUIDPipe) id: string, @Body() body: ChangeRefundDto, @Req() request: AuthenticatedRequest) {
    return RefundResponseDto.from(await this.service.transition(id, body, request.actorId));
  }
}
