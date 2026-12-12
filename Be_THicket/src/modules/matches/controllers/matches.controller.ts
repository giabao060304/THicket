import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { FixtureDto, ListMatchesDto, MatchSaleDto, MatchStatusDto, RescheduleMatchDto } from '../dtos/request/match.dto';
import { MatchesService } from '../services/matches.service';

const write = 'matches:write';
@Controller('matches')
@UsePipes(RequestValidationPipe)
export class MatchesController {
  constructor(private readonly service: MatchesService) {}
  @Get()
  list(@Query() query: ListMatchesDto) { return this.service.list(query); }

  @Get('admin')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  admin(@Query() query: ListMatchesDto) { return this.service.list(query, false); }

  @Get('home-venue')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  homeVenue() { return this.service.homeVenue(); }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) { return this.service.get(id); }

  @Post()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  create(@Body() body: FixtureDto, @Req() request: AuthenticatedRequest) { return this.service.save(body, request.actorId); }

  @Put(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: FixtureDto, @Req() request: AuthenticatedRequest) {
    return this.service.save(body, request.actorId, id);
  }

  @Patch(':id/status')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  status(@Param('id', ParseUUIDPipe) id: string, @Body() body: MatchStatusDto, @Req() request: AuthenticatedRequest) {
    return this.service.status(id, body.status, request.actorId);
  }

  @Patch(':id/sales')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  sales(@Param('id', ParseUUIDPipe) id: string, @Body() body: MatchSaleDto, @Req() request: AuthenticatedRequest) {
    return this.service.sale(id, body.saleStatus, request.actorId);
  }

  @Patch(':id/reschedule')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  reschedule(@Param('id', ParseUUIDPipe) id: string, @Body() body: RescheduleMatchDto, @Req() request: AuthenticatedRequest) {
    return this.service.reschedule(id, body, request.actorId);
  }
}
