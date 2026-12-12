import { Injectable } from '@nestjs/common';
import { isSystemRole } from '../../../common/constants/system-roles';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import { RolesRepository } from '../repositories/roles.repository';
import { RoleExceptions } from '../../../common/exceptions/roles.exceptions';

@Injectable()
export class RolesService {
  constructor(private readonly roles: RolesRepository) {}

  async list(limit: number, cursor?: string) {
    return toCursorPage(await this.roles.findPage(limit, cursor), limit);
  }

  async get(id: string) {
    const role = await this.roles.findById(id);
    if (!role) throw RoleExceptions.roleNotFound();
    return role;
  }

  async create(code: string, actorId: string) {
    if (isSystemRole(code) && code !== code.toUpperCase()) {
      throw RoleExceptions.canonicalRoleCodeRequired();
    }
    try {
      return await this.roles.create(code, actorId);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw RoleExceptions.duplicateRoleCode();
      throw error;
    }
  }

  async update(id: string, code: string, actorId: string) {
    if (isSystemRole(code) && code !== code.toUpperCase()) {
      throw RoleExceptions.canonicalRoleCodeRequired();
    }
    try {
      const role = await this.roles.update(id, code, actorId);
      if (!role) throw RoleExceptions.roleNotFound();
      return role;
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw RoleExceptions.duplicateRoleCode();
      if (isPrismaError(error, 'P2025')) throw RoleExceptions.roleNotFound();
      throw error;
    }
  }

  async remove(id: string, actorId: string): Promise<void> {
    try {
      if (!(await this.roles.delete(id, actorId))) throw RoleExceptions.roleNotFound();
    } catch (error) {
      if (isPrismaError(error, 'P2003')) throw RoleExceptions.assignedRoleCannotBeDeleted();
      throw error;
    }
  }

  async listPermissionCatalog(limit: number, cursor?: string) {
    return toCursorPage(await this.roles.listPermissions(limit, cursor), limit);
  }

  async listPermissions(id: string) {
    const permissions = await this.roles.findPermissions(id);
    if (!permissions) throw RoleExceptions.roleNotFound();
    return permissions;
  }

  async setPermissions(id: string, permissionIds: string[], actorId: string) {
    let result: Awaited<ReturnType<RolesRepository['replacePermissions']>>;
    try {
      result = await this.roles.replacePermissions(
        id,
        permissionIds.map((permissionId) => permissionId.toLowerCase()),
        actorId,
      );
    } catch (error) {
      if (isPrismaError(error, 'P2003')) {
        throw RoleExceptions.permissionsChanged();
      }
      throw error;
    }

    switch (result.status) {
      case 'role-not-found':
        throw RoleExceptions.roleNotFound();
      case 'permission-not-found':
        throw RoleExceptions.permissionsNotFound();
      case 'cannot-grant':
        throw RoleExceptions.permissionGrantForbidden();
      case 'updated':
        return result.permissions;
    }
  }
}
