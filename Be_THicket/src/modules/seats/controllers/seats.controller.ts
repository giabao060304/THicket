import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import {
  CreateSeatDto, CreateSeatRowDto, CreateSeatsBulkDto, ListSeatRowsDto, ListSeatsDto, UpdateSeatDto, UpdateSeatRowDto,
} from '../dtos/request/seat.dto';
import { SeatResponseDto, SeatRowResponseDto } from '../dtos/response/seat-response.dto';
import { SeatsService } from '../services/seats.service';

const writePermission = 'seats:write';

@Controller('seats')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['seats:read', writePermission])
export class SeatsController {
  constructor(private readonly service: SeatsService) {}

  @Get()
  async list(@Query() query: ListSeatsDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(SeatResponseDto.from), nextCursor };
  }

  @Get('rows')
  async listRows(@Query() query: ListSeatRowsDto) {
    const { items, nextCursor } = await this.service.listRows(query);
    return { items: items.map(SeatRowResponseDto.from), nextCursor };
  }

  @Get('rows/:id')
  async getRow(@Param('id', ParseUUIDPipe) id: string) {
    return SeatRowResponseDto.from(await this.service.getRow(id));
  }

  @Post('rows')
  @RequireAnyPermission([writePermission])
  async createRow(@Body() body: CreateSeatRowDto) {
    return SeatRowResponseDto.from(await this.service.createRow(body));
  }

  @Patch('rows/:id')
  @RequireAnyPermission([writePermission])
  async updateRow(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSeatRowDto) {
    return SeatRowResponseDto.from(await this.service.updateRow(id, body));
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return SeatResponseDto.from(await this.service.get(id));
  }

  @Post()
  @RequireAnyPermission([writePermission])
  async create(@Body() body: CreateSeatDto) {
    return SeatResponseDto.from(await this.service.create(body));
  }

  @Post('bulk')
  @RequireAnyPermission([writePermission])
  async createBulk(@Body() body: CreateSeatsBulkDto) {
    const seats = await this.service.createBulk(body);
    return { count: seats.length, items: seats.map(SeatResponseDto.from) };
  }

  @Patch(':id')
  @RequireAnyPermission([writePermission])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSeatDto) {
    return SeatResponseDto.from(await this.service.update(id, body));
  }

  @Delete(':id')
  @RequireAnyPermission([writePermission])
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }
}
