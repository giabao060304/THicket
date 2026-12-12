import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe,
  Patch, Post, Query, UseGuards, UsePipes,
} from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateTeamDto, UpdateTeamDto } from '../dtos/request/team.dto';
import { TeamResponseDto } from '../dtos/response/team-response.dto';
import { TeamsService } from '../services/teams.service';

const writePermission = 'teams:write';

@Controller('teams')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['teams:read', writePermission])
export class TeamsController {
  constructor(private readonly service: TeamsService) {}

  @Get()
  async list(@Query() query: ActiveCatalogPageDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(TeamResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return TeamResponseDto.from(await this.service.get(id));
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() body: CreateTeamDto) {
    return TeamResponseDto.from(await this.service.create(body));
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateTeamDto) {
    return TeamResponseDto.from(await this.service.update(id, body));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAnyPermission([writePermission])
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
