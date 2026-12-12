import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { StandResponseDto } from '../../stands/dtos/response/stand-response.dto';
import { CreateGateDto, UpdateGateDto } from '../dtos/request/gate.dto';
import { CreateStadiumDto, UpdateStadiumDto } from '../dtos/request/stadium.dto';
import { GateResponseDto, StadiumResponseDto } from '../dtos/response/stadium-response.dto';
import { StadiumsService } from '../services/stadiums.service';

const writePermission = 'stadiums:write';

@Controller('stadiums')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['stadiums:read', writePermission])
export class StadiumsController {
  constructor(private readonly service: StadiumsService) {}

  @Get()
  async list(@Query() query: ActiveCatalogPageDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(StadiumResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return StadiumResponseDto.from(await this.service.get(id));
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() data: CreateStadiumDto) {
    return StadiumResponseDto.from(await this.service.create(data));
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() data: UpdateStadiumDto) {
    return StadiumResponseDto.from(await this.service.update(id, data));
  }

  @Get(':id/gates')
  async listGates(@Param('id', ParseUUIDPipe) id: string, @Query() query: ActiveCatalogPageDto) {
    const { items, nextCursor } = await this.service.listGates(id, query);
    return { items: items.map(GateResponseDto.from), nextCursor };
  }

  @Post(':id/gates')
  @RequireAnyPermission([writePermission])
  async createGate(@Param('id', ParseUUIDPipe) id: string, @Body() data: CreateGateDto) {
    return GateResponseDto.from(await this.service.createGate(id, data));
  }

  @Patch(':id/gates/:gateId')
  @RequireAnyPermission([writePermission])
  async updateGate(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('gateId', ParseUUIDPipe) gateId: string,
    @Body() data: UpdateGateDto,
  ) {
    return GateResponseDto.from(await this.service.updateGate(id, gateId, data));
  }

  @Get(':id/stands')
  async listStands(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.service.listStands(id, query);
    return { items: items.map(StandResponseDto.from), nextCursor };
  }
}
