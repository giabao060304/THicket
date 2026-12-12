import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { SeatResponseDto, SeatRowResponseDto } from '../../seats/dtos/response/seat-response.dto';
import { CreateSectionDto, ListSectionsDto, UpdateSectionDto } from '../dtos/request/section.dto';
import { SectionResponseDto } from '../dtos/response/section-response.dto';
import { SectionsService } from '../services/sections.service';

const writePermission = 'sections:write';

@Controller('sections')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['sections:read', writePermission])
export class SectionsController {
  constructor(private readonly service: SectionsService) {}

  @Get()
  async list(@Query() query: ListSectionsDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(SectionResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return SectionResponseDto.from(await this.service.get(id));
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() body: CreateSectionDto) {
    return SectionResponseDto.from(await this.service.create(body));
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSectionDto) {
    return SectionResponseDto.from(await this.service.update(id, body));
  }

  @Get(':id/rows')
  async listChildren(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.service.listChildren(id, query);
    return { items: items.map(SeatRowResponseDto.from), nextCursor };
  }

  @Get(':id/seats')
  async listSeats(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.service.listSeats(id, query);
    return { items: items.map(SeatResponseDto.from), nextCursor };
  }
}
