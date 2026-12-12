import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { SectionResponseDto } from '../../sections/dtos/response/section-response.dto';
import { CreateStandDto, ListStandsDto, UpdateStandDto } from '../dtos/request/stand.dto';
import { StandResponseDto } from '../dtos/response/stand-response.dto';
import { StandsService } from '../services/stands.service';

const writePermission = 'stands:write';

@Controller('stands')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['stands:read', writePermission])
export class StandsController {
  constructor(private readonly service: StandsService) {}

  @Get()
  async list(@Query() query: ListStandsDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(StandResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return StandResponseDto.from(await this.service.get(id));
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() body: CreateStandDto) {
    return StandResponseDto.from(await this.service.create(body));
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateStandDto) {
    return StandResponseDto.from(await this.service.update(id, body));
  }

  @Get(':id/sections')
  async listChildren(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.service.listChildren(id, query);
    return { items: items.map(SectionResponseDto.from), nextCursor };
  }
}
