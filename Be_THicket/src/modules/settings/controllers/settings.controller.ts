import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { SettingKeyDto } from '../dtos/request/setting-key.dto';
import { UpsertSettingDto } from '../dtos/request/upsert-setting.dto';
import { SettingResponseDto } from '../dtos/response/setting-response.dto';
import { SettingsService } from '../services/settings.service';

const writePermission = 'settings:write';

@Controller('settings')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['settings:read', writePermission])
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  async list(@Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.settings.list(query.limit, query.cursor);
    return { items: items.map(SettingResponseDto.from), nextCursor };
  }

  @Get(':key')
  async get(@Param() { key }: SettingKeyDto) {
    return SettingResponseDto.from(await this.settings.get(key));
  }

  @Put(':key')
  @RequireAnyPermission([writePermission])
  async save(@Param() { key }: SettingKeyDto, @Body() body: UpsertSettingDto, @Req() request: AuthenticatedRequest) {
    return SettingResponseDto.from(await this.settings.save(key, body.value, request.actorId));
  }

  @Post(':key/reset')
  @HttpCode(HttpStatus.OK)
  @RequireAnyPermission([writePermission])
  async reset(@Param() { key }: SettingKeyDto, @Req() request: AuthenticatedRequest) {
    return SettingResponseDto.from(await this.settings.restoreDefault(key, request.actorId));
  }

  @Delete(':key')
  @RequireAnyPermission([writePermission])
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param() { key }: SettingKeyDto, @Req() request: AuthenticatedRequest) {
    return this.settings.remove(key, request.actorId);
  }
}
