import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateOrderDto, ListOrdersDto } from '../dtos/request/order.dto';
import { OrderQuoteResponseDto, OrderResponseDto } from '../dtos/response/order-response.dto';
import { OrdersService } from '../services/orders.service';

@Controller('orders')
@UsePipes(RequestValidationPipe)
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Get()
  @UseGuards(AccessTokenGuard)
  async list(@Query() query: ListOrdersDto, @Req() request: AuthenticatedRequest) {
    const { items, nextCursor } = await this.service.list(query, request.actorId);
    return { items: items.map(OrderResponseDto.from), nextCursor };
  }

  @Get('admin')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['orders:read'])
  async listAdmin(@Query() query: ListOrdersDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(OrderResponseDto.from), nextCursor };
  }

  @Get('counter/me')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['sales:counter'])
  async listCounter(@Query() query: ListOrdersDto, @Req() request: AuthenticatedRequest) {
    const { items, nextCursor } = await this.service.listCounter(query, request.actorId);
    return { items: items.map(OrderResponseDto.from), nextCursor };
  }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  async get(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return OrderResponseDto.from(await this.service.get(id, request.actorId));
  }

  @Post()
  @UseGuards(AccessTokenGuard)
  async create(@Body() body: CreateOrderDto, @Req() request: AuthenticatedRequest) {
    return OrderResponseDto.from(await this.service.create(body, request.actorId));
  }

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  async quote(@Body() body: CreateOrderDto, @Req() request: AuthenticatedRequest) {
    return OrderQuoteResponseDto.from(await this.service.quote(body, request.actorId));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  cancel(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.cancel(id, request.actorId);
  }
}
