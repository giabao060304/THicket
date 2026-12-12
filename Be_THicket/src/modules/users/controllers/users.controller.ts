import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards, UsePipes } from '@nestjs/common';
import { RequireAnyPermission } from '../../../common/decorators/require-any-permission.decorator';
import { STAFF_DIRECTORY_ROLES } from '../../../common/constants/system-roles';
import { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { SearchPageDto } from '../../../common/dtos/request/search-page.dto';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { CreateStaffDto } from '../dtos/request/create-staff.dto';
import { ListUsersDto } from '../dtos/request/list-users.dto';
import { SetUserRolesDto } from '../dtos/request/set-user-roles.dto';
import { UpdateProfileDto } from '../dtos/request/update-profile.dto';
import { UpdateUserStatusDto } from '../dtos/request/update-user-status.dto';
import { UserResponseDto } from '../dtos/response/user-response.dto';
import { PurchasedTicketResponseDto } from '../dtos/response/purchased-ticket-response.dto';
import { UserRoleResponseDto } from '../dtos/response/user-role-response.dto';
import { UsersService } from '../services/users.service';

const readPermissions = ['users:read', 'users:write'];
const writePermissions = ['users:write'];

@Controller('users')
@UsePipes(RequestValidationPipe)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @UseGuards(AccessTokenGuard)
  async me(@Req() request: AuthenticatedRequest) {
    return UserResponseDto.from(await this.users.get(request.actorId));
  }

  @Get('me/access')
  @UseGuards(AccessTokenGuard)
  myAccess(@Req() request: AuthenticatedRequest) {
    return this.users.access(request.actorId);
  }

  @Patch('me')
  @UseGuards(AccessTokenGuard)
  async updateMe(@Req() request: AuthenticatedRequest, @Body() body: UpdateProfileDto) {
    return UserResponseDto.from(await this.users.updateProfile(request.actorId, body, request.actorId));
  }

  @Get('me/tickets')
  @UseGuards(AccessTokenGuard)
  async myTickets(@Req() request: AuthenticatedRequest, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.users.listPurchasedTickets(request.actorId, query.limit, query.cursor);
    return { items: items.map(PurchasedTicketResponseDto.from), nextCursor };
  }

  @Get('directory/shifts')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['staff-assignments:write'])
  shiftDirectory(@Query() query: SearchPageDto) {
    return this.users.directory(query, STAFF_DIRECTORY_ROLES);
  }

  @Get('directory/support')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['support:manage'])
  supportDirectory(@Query() query: SearchPageDto) {
    return this.users.directory(query, STAFF_DIRECTORY_ROLES);
  }

  @Get('directory/notifications')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(['notifications:write'])
  notificationDirectory(@Query() query: SearchPageDto) {
    return this.users.directory(query);
  }

  @Post('staff')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(writePermissions)
  async createStaff(@Body() body: CreateStaffDto, @Req() request: AuthenticatedRequest) {
    return UserResponseDto.from(await this.users.createStaff(body, request.actorId));
  }

  @Get()
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(readPermissions)
  async list(@Query() query: ListUsersDto) {
    const { items, nextCursor } = await this.users.list(query);
    return { items: items.map(UserResponseDto.from), nextCursor };
  }

  @Patch(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(writePermissions)
  async update(
    @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateProfileDto, @Req() request: AuthenticatedRequest,
  ) {
    return UserResponseDto.from(await this.users.updateProfile(id, body, request.actorId));
  }

  @Get(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(readPermissions)
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return UserResponseDto.from(await this.users.get(id));
  }

  @Patch(':id/status')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(writePermissions)
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserStatusDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return UserResponseDto.from(await this.users.setStatus(id, body.status, request.actorId));
  }

  @Delete(':id')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(writePermissions)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    await this.users.setStatus(id, 'DISABLED', request.actorId, true);
  }

  @Get(':id/roles')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(readPermissions)
  async listRoles(@Param('id', ParseUUIDPipe) id: string) {
    return (await this.users.listRoles(id)).map(UserRoleResponseDto.from);
  }

  @Get(':id/tickets')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(readPermissions)
  async purchasedTickets(@Param('id', ParseUUIDPipe) id: string, @Query() query: CursorPageDto) {
    const { items, nextCursor } = await this.users.listPurchasedTickets(id, query.limit, query.cursor);
    return { items: items.map(PurchasedTicketResponseDto.from), nextCursor };
  }

  @Put(':id/roles')
  @UseGuards(PermissionsGuard)
  @RequireAnyPermission(writePermissions)
  async setRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetUserRolesDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return (await this.users.setRoles(id, body.roleIds, request.actorId)).map(UserRoleResponseDto.from);
  }
}
