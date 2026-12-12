import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { GenerateMatchSeatsDto, LockMatchSeatDto, MatchPriceDto, MatchSeatPageDto } from '../dtos/request/match-seat.dto';
import { MatchSeatsService } from '../services/match-seats.service';

@Controller('match-seats')
@UsePipes(RequestValidationPipe)
export class MatchSeatsController {
  constructor(private readonly service: MatchSeatsService) {}

  @Get('venue-layout')
  homeLayout() { return this.service.homeLayout(); }

  @Get(':id')
  list(@Param('id', ParseUUIDPipe) id: string, @Query() query: MatchSeatPageDto) { return this.service.list(id, query); }

  @Get(':id/prices')
  prices(@Param('id', ParseUUIDPipe) id: string) { return this.service.prices(id); }

  @Get(':id/layout')
  layout(@Param('id', ParseUUIDPipe) id: string) { return this.service.layout(id); }

  @Get(':id/zones')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['match-seats:write'])
  zones(@Param('id', ParseUUIDPipe) id: string) { return this.service.zones(id); }

  @Post(':id/generate')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['match-seats:write'])
  generate(@Param('id', ParseUUIDPipe) id: string, @Body() body: GenerateMatchSeatsDto, @Req() request: AuthenticatedRequest) {
    return this.service.generate(id, body.sectionIds, request.actorId);
  }

  @Put(':id/prices')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['match-seats:write'])
  savePrice(@Param('id', ParseUUIDPipe) id: string, @Body() body: MatchPriceDto, @Req() request: AuthenticatedRequest) {
    return this.service.savePrice(id, body, request.actorId);
  }

  @Patch(':id/seats/:seatId')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['match-seats:write'])
  lock(@Param('id', ParseUUIDPipe) id: string, @Param('seatId', ParseUUIDPipe) seatId: string,
    @Body() body: LockMatchSeatDto, @Req() request: AuthenticatedRequest) {
    return this.service.lock(id, seatId, body.locked, request.actorId);
  }
}
