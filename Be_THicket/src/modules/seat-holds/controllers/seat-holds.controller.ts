import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateHoldDto, CreateCounterHoldDto } from '../dtos/request/create-hold.dto';
import { UpdateCartDto } from '../dtos/request/update-cart.dto';
import { SeatHoldResponseDto } from '../dtos/response/seat-hold-response.dto';
import { SeatHoldsService } from '../services/seat-holds.service';

@Controller('seat-holds')
@UsePipes(RequestValidationPipe)
export class SeatHoldsController {
  constructor(private readonly service: SeatHoldsService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  async create(@Body() body: CreateHoldDto, @Req() request: AuthenticatedRequest) {
    return SeatHoldResponseDto.from(await this.service.create(body, request.actorId));
  }

  @Post('counter')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['sales:counter'])
  async createCounter(@Body() body: CreateCounterHoldDto, @Req() request: AuthenticatedRequest) {
    return SeatHoldResponseDto.from(await this.service.createCounter(body, request.actorId));
  }

  @Get('cart/:matchId')
  @UseGuards(AccessTokenGuard)
  async cart(@Param('matchId', ParseUUIDPipe) matchId: string, @Req() request: AuthenticatedRequest) {
    return { cart: await this.service.cart(matchId, request.actorId) };
  }

  @Put('cart/:matchId')
  @UseGuards(AccessTokenGuard)
  async updateCart(@Param('matchId', ParseUUIDPipe) matchId: string, @Body() body: UpdateCartDto, @Req() request: AuthenticatedRequest) {
    return this.service.updateCart(matchId, request.actorId, body);
  }

  @Get(':id')
  @UseGuards(AccessTokenGuard)
  async get(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return SeatHoldResponseDto.from(await this.service.get(id, request.actorId));
  }

  @Delete(':id')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.cancel(id, request.actorId);
  }
}
