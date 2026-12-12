import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { ListSeasonsDto } from '../dtos/request/list-seasons.dto';
import { CreateSeasonDto, UpdateSeasonDto, UpdateSeasonStatusDto } from '../dtos/request/season.dto';
import { SeasonResponseDto } from '../dtos/response/season-response.dto';
import { SeasonsService } from '../services/seasons.service';

const writePermission = 'seasons:write';

@Controller('seasons')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['seasons:read', writePermission])
export class SeasonsController {
  constructor(private readonly service: SeasonsService) {}

  @Get()
  async list(@Query() query: ListSeasonsDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(SeasonResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return SeasonResponseDto.from(await this.service.get(id));
  }

  @Get(':id/matches')
  listMatches(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    return this.service.listMatches(id, query);
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() body: CreateSeasonDto) {
    return SeasonResponseDto.from(await this.service.create(body));
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSeasonDto) {
    return SeasonResponseDto.from(await this.service.update(id, body));
  }

  @Patch(':id/status')
  @RequireAnyPermission([writePermission])
  async updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSeasonStatusDto) {
    return SeasonResponseDto.from(await this.service.setStatus(id, body.status));
  }
}
