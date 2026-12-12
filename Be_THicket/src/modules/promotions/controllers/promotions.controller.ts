import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { ActiveCatalogPageDto } from '../../../common/dtos/request/active-catalog-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { PromotionActiveDto, PromotionDto } from '../dtos/request/promotion.dto';
import { PromotionResponseDto } from '../dtos/response/promotion-response.dto';
import { PromotionsService } from '../services/promotions.service';

const write = 'promotions:write';

@Controller('promotions')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['promotions:read', write])
export class PromotionsController {
  constructor(private readonly service: PromotionsService) {}

  @Get()
  async list(@Query() query: ActiveCatalogPageDto) {
    const { items, nextCursor } = await this.service.list(query);
    return { items: items.map(PromotionResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) { return PromotionResponseDto.from(await this.service.get(id)); }

  @Post()
  @RequireAnyPermission([write])
  async create(@Body() body: PromotionDto) { return PromotionResponseDto.from(await this.service.create(body)); }

  @Put(':id')
  @RequireAnyPermission([write])
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: PromotionDto) {
    return PromotionResponseDto.from(await this.service.update(id, body));
  }

  @Patch(':id/active')
  @RequireAnyPermission([write])
  async setActive(@Param('id', ParseUUIDPipe) id: string, @Body() body: PromotionActiveDto) {
    return PromotionResponseDto.from(await this.service.setActive(id, body.active));
  }
}
