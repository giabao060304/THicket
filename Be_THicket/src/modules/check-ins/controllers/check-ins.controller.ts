import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CheckInStatsDto, CreateCheckInDto, ListCheckInsDto } from '../dtos/request/check-in.dto';
import { CheckInsService } from '../services/check-ins.service';

@Controller('check-ins')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
export class CheckInsController {
  constructor(private readonly service: CheckInsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @RequireAnyPermission(['check-ins:write'])
  create(@Body() data: CreateCheckInDto, @Req() request: AuthenticatedRequest) {
    return this.service.create(data, request.actorId);
  }

  @Get()
  @RequireAnyPermission(['check-ins:read'])
  list(@Query() query: ListCheckInsDto) { return this.service.list(query); }

  @Get('me')
  @RequireAnyPermission(['check-ins:write'])
  mine(@Query() query: ListCheckInsDto, @Req() request: AuthenticatedRequest) {
    return this.service.list(query, request.actorId);
  }

  @Get('stats')
  @RequireAnyPermission(['check-ins:read'])
  stats(@Query() query: CheckInStatsDto) { return this.service.stats(query.matchId); }
}
