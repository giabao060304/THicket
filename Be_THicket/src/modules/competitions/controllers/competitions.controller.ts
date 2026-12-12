import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe,
  Patch, Post, Query, UseGuards, UsePipes,
} from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { toSeasonSummary } from '../../../common/dtos/response/season-summary-response.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateCompetitionDto, UpdateCompetitionDto } from '../dtos/request/competition.dto';
import { CompetitionResponseDto } from '../dtos/response/competition-response.dto';
import { CompetitionsService } from '../services/competitions.service';

const writePermission = 'competitions:write';

@Controller('competitions')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['competitions:read', writePermission])
export class CompetitionsController {
  constructor(private readonly service: CompetitionsService) {}

  @Get()
  async list(@Query() query: ActiveCatalogPageDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(CompetitionResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return CompetitionResponseDto.from(await this.service.get(id));
  }

  @Get(':id/seasons')
  async listSeasons(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.service.listSeasons(id, query);
    return { items: items.map(toSeasonSummary), nextCursor };
  }

  @Get(':id/matches')
  listMatches(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    return this.service.listMatches(id, query);
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() body: CreateCompetitionDto) {
    return CompetitionResponseDto.from(await this.service.create(body));
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateCompetitionDto) {
    return CompetitionResponseDto.from(await this.service.update(id, body));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAnyPermission([writePermission])
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
