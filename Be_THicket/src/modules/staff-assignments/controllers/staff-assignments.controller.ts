import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateAssignmentDto, ListAssignmentsDto, ShiftDto } from '../dtos/request/staff-assignment.dto';
import { StaffAssignmentsService } from '../services/staff-assignments.service';

const write = 'staff-assignments:write';
@Controller('staff-assignments')
@UsePipes(RequestValidationPipe)
export class StaffAssignmentsController {
  constructor(private readonly service: StaffAssignmentsService) {}

  @Get('me')
  @UseGuards(AccessTokenGuard)
  mine(@Query() query: ListAssignmentsDto, @Req() request: AuthenticatedRequest) {
    return this.service.list(query, request.actorId);
  }

  @Post('me/:id/start')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  start(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.clock(id, request.actorId, true);
  }

  @Post('me/:id/end')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  end(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.clock(id, request.actorId, false);
  }

  @Get()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['staff-assignments:read', write])
  list(@Query() query: ListAssignmentsDto) { return this.service.list(query); }

  @Get('gates/:matchId')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  gates(@Param('matchId', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    return this.service.gates(id, query);
  }

  @Post()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  create(@Body() body: CreateAssignmentDto, @Req() request: AuthenticatedRequest) {
    return this.service.create(body, request.actorId);
  }

  @Put(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: ShiftDto, @Req() request: AuthenticatedRequest) {
    return this.service.update(id, body, request.actorId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission([write])
  cancel(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.service.cancel(id, request.actorId);
  }
}
