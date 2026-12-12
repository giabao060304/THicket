import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateRoleDto } from '../dtos/request/create-role.dto';
import { ListRolesDto } from '../dtos/request/list-roles.dto';
import { SetRolePermissionsDto } from '../dtos/request/set-role-permissions.dto';
import { UpdateRoleDto } from '../dtos/request/update-role.dto';
import type { RolePageResponseDto } from '../dtos/response/role-page-response.dto';
import { RolePermissionResponseDto } from '../dtos/response/role-permission-response.dto';
import { RoleResponseDto } from '../dtos/response/role-response.dto';
import { RolesService } from '../services/roles.service';

const ROLE_WRITE_PERMISSION = 'roles:write';

@Controller('roles')
@UseGuards(PermissionsGuard)
@UsePipes(RequestValidationPipe)
@RequireAnyPermission(['roles:read', ROLE_WRITE_PERMISSION])
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  async list(@Query() query: ListRolesDto): Promise<RolePageResponseDto> {
    const { items, nextCursor } = await this.roles.list(query.limit, query.cursor);
    return { items: items.map(RoleResponseDto.from), nextCursor };
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string): Promise<RoleResponseDto> {
    return RoleResponseDto.from(await this.roles.get(id));
  }

  @Get('catalog/permissions')
  async listPermissionCatalog(@Query() query: ListRolesDto) {
    const { items, nextCursor } = await this.roles.listPermissionCatalog(query.limit, query.cursor);
    return { items: items.map(RolePermissionResponseDto.from), nextCursor };
  }

  @Post()
  @RequireAnyPermission([ROLE_WRITE_PERMISSION])
  async create(@Body() body: CreateRoleDto, @Req() request: AuthenticatedRequest): Promise<RoleResponseDto> {
    return RoleResponseDto.from(await this.roles.create(body.code, request.actorId));
  }

  @Patch(':id')
  @RequireAnyPermission([ROLE_WRITE_PERMISSION])
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateRoleDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RoleResponseDto> {
    return RoleResponseDto.from(await this.roles.update(id, body.code, request.actorId));
  }

  @Delete(':id')
  @RequireAnyPermission([ROLE_WRITE_PERMISSION])
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.roles.remove(id, request.actorId);
  }

  @Get(':id/permissions')
  async listPermissions(@Param('id', ParseUUIDPipe) id: string): Promise<RolePermissionResponseDto[]> {
    const permissions = await this.roles.listPermissions(id);
    return permissions.map(RolePermissionResponseDto.from);
  }

  @Put(':id/permissions')
  @RequireAnyPermission([ROLE_WRITE_PERMISSION])
  async setPermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetRolePermissionsDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<RolePermissionResponseDto[]> {
    const permissions = await this.roles.setPermissions(id, body.permissionIds, request.actorId);
    return permissions.map(RolePermissionResponseDto.from);
  }
}
