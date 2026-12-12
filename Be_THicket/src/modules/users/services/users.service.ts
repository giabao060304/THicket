import { Injectable } from '@nestjs/common';
import { STAFF_ROLE_CODE } from '../../../common/constants/system-roles';
import { permissionsForDuties, STAFF_WORKSPACE_PERMISSION } from '../../../common/utils/staff-access';
import type { SearchPageDto } from '../../../common/dtos/request/search-page.dto';
import type { ManagedUserStatus } from '../../../common/types/user-status.type';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import { hashPassword } from '../../../common/utils/password-hash';
import type { CreateStaffDto } from '../dtos/request/create-staff.dto';
import type { ListUsersDto } from '../dtos/request/list-users.dto';
import type { UpdateProfileDto } from '../dtos/request/update-profile.dto';
import { UsersRepository } from '../repositories/users.repository';
import { ImageAssetsService } from '../../media/image-assets.service';
import { AuthExceptions } from '../../../common/exceptions/auth.exceptions';
import { UserExceptions } from '../../../common/exceptions/users.exceptions';

@Injectable()
export class UsersService {
  constructor(private readonly users: UsersRepository, private readonly images: ImageAssetsService) {}

  async list(query: ListUsersDto) {
    return toCursorPage(await this.users.list(query), query.limit);
  }

  async access(id: string) {
    const assignments = await this.users.access(id);
    const roles = assignments.map(({ role }) => role.code).sort();
    const permissions = assignments.flatMap(({ role }) => role.code === STAFF_ROLE_CODE
      ? [STAFF_WORKSPACE_PERMISSION]
      : role.rolePermissionsByRole.map(({ permission }) => permission.code));
    let shiftEndsAt: Date | null = null;
    if (roles.includes(STAFF_ROLE_CODE)) {
      const shifts = await this.users.activeDuties(id);
      permissions.push(...permissionsForDuties(shifts.map(({ duty }) => duty)));
      shiftEndsAt = shifts[0]?.endsAt ?? null;
    }
    return {
      roles,
      permissions: [...new Set(permissions)].sort(),
      ...(shiftEndsAt && { shiftEndsAt }),
    };
  }

  async directory(query: SearchPageDto, roles?: string[]) {
    return toCursorPage(await this.users.directory(query, roles), query.limit);
  }

  async get(id: string) {
    const user = await this.users.find(id);
    if (!user) throw UserExceptions.userNotFound();
    return user;
  }

  async createStaff(body: CreateStaffDto, actorId: string) {
    try {
      const result = await this.users.createStaff(body, await hashPassword(body.password), actorId);
      switch (result.status) {
        case 'role-not-found': throw UserExceptions.staffRoleNotConfigured();
        case 'cannot-grant': throw UserExceptions.roleGrantForbidden();
        case 'created': return result.user;
      }
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw AuthExceptions.emailAlreadyRegistered();
      throw error;
    }
  }

  async listPurchasedTickets(id: string, limit: number, cursor?: string) {
    await this.get(id);
    return toCursorPage(await this.users.listPurchasedTickets(id, limit, cursor), limit);
  }

  async updateProfile(id: string, { avatarImage, ...data }: UpdateProfileDto, actorId: string) {
    const image = await this.images.prepare('AVATAR', avatarImage, data.avatarUrl);
    if (data.fullName === undefined && data.phone === undefined && image.url === undefined) {
      throw UserExceptions.profileFieldsRequired();
    }
    if (data.avatarUrl && !image.asset) {
      const avatar = new URL(data.avatarUrl);
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      if (avatar.hostname !== 'res.cloudinary.com' || avatar.port || avatar.username || avatar.password ||
          !cloudName || !avatar.pathname.startsWith('/' + cloudName + '/image/upload/')) {
        throw UserExceptions.invalidAvatarUrl();
      }
    }
    try {
      return await this.users.updateProfile(id, { ...data, avatarUrl: image.url }, actorId, image);
    } catch (error) {
      if (isPrismaError(error, 'P2025')) throw UserExceptions.userNotFound();
      throw error;
    }
  }

  async setStatus(id: string, status: ManagedUserStatus, actorId: string, remove = false) {
    if (id.toLowerCase() === actorId.toLowerCase() && status !== 'ACTIVE') {
      throw UserExceptions.selfDisableForbidden();
    }
    try {
      return await this.users.updateStatus(id, status, actorId, remove);
    } catch (error) {
      if (isPrismaError(error, 'P2025')) throw UserExceptions.userNotFound();
      throw error;
    }
  }

  async listRoles(id: string) {
    const roles = await this.users.listRoles(id);
    if (!roles) throw UserExceptions.userNotFound();
    return roles;
  }

  async setRoles(id: string, roleIds: string[], actorId: string) {
    let result: Awaited<ReturnType<UsersRepository['replaceRoles']>>;
    try {
      result = await this.users.replaceRoles(id, roleIds.map((roleId) => roleId.toLowerCase()), actorId);
    } catch (error) {
      if (isPrismaError(error, 'P2003')) throw UserExceptions.rolesChanged();
      throw error;
    }
    switch (result.status) {
      case 'user-not-found': throw UserExceptions.userNotFound();
      case 'role-not-found': throw UserExceptions.rolesNotFound();
      case 'cannot-grant': throw UserExceptions.roleGrantForbidden();
      case 'updated': return result.roles;
    }
  }
}
