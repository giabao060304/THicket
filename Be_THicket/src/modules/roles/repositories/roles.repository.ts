import { Injectable } from '@nestjs/common';
import { ADMIN_ROLE_CODE, isSystemRole } from '../../../common/constants/system-roles';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import { RoleExceptions } from '../../../common/exceptions/roles.exceptions';

const permissionSelect = { id: true, code: true } satisfies Prisma.PermissionSelect;

@Injectable()
export class RolesRepository {
  constructor(private readonly prisma: PrismaService, private readonly auditLogs: AuditLogsService) {}

  findPage(limit: number, afterId?: string) {
    return this.prisma.role.findMany({
      where: afterId ? { id: { gt: afterId } } : undefined,
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
  }

  findById(id: string) {
    return this.prisma.role.findUnique({ where: { id } });
  }

  create(code: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({ data: { code } });
      await this.auditLogs.record(tx, {
        actorId, action: 'ROLE_CREATED', entityType: 'role', entityId: role.id,
        details: { after: { code } },
      });
      return role;
    });
  }

  update(id: string, code: string, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const previous = await this.lockRole(tx, id);
      if (!previous) return null;
      if (isSystemRole(previous.code) && previous.code !== code) {
        throw RoleExceptions.systemRoleCannotBeRenamed();
      }
      const role = await tx.role.update({ where: { id }, data: { code } });
      await this.auditLogs.record(tx, {
        actorId, action: 'ROLE_UPDATED', entityType: 'role', entityId: id,
        details: { before: { code: previous.code }, after: { code } },
      });
      return role;
    });
  }

  async delete(id: string, actorId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const previous = await this.lockRole(tx, id);
      if (!previous) return false;
      if (isSystemRole(previous.code)) throw RoleExceptions.systemRoleCannotBeDeleted();

      // The user_roles foreign key rejects deletion of an assigned role.
      // The transaction also rolls back any permission deletions in that case.
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.role.delete({ where: { id } });
      await this.auditLogs.record(tx, {
        actorId, action: 'ROLE_DELETED', entityType: 'role', entityId: id,
        details: { before: { code: previous.code } },
      });
      return true;
    });
  }

  async findPermissions(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      select: {
        rolePermissionsByRole: {
          select: { permission: { select: permissionSelect } },
          orderBy: { permission: { code: 'asc' } },
        },
      },
    });

    return role?.rolePermissionsByRole.map(({ permission }) => permission) ?? null;
  }

  listPermissions(limit: number, cursor?: string) {
    return this.prisma.permission.findMany({
      where: cursor ? { id: { gt: cursor } } : undefined,
      orderBy: { id: 'asc' }, take: limit + 1, select: permissionSelect,
    });
  }

  async replacePermissions(roleId: string, permissionIds: string[], actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const role = await this.lockRole(tx, roleId);
      if (!role) return { status: 'role-not-found' } as const;
      const previous = await tx.rolePermission.findMany({
        where: { roleId }, select: { permissionId: true, permission: { select: { code: true } } },
      });
      if (role.code.toUpperCase() === ADMIN_ROLE_CODE && previous.some(({ permissionId, permission }) =>
        ['roles:write', 'users:write'].includes(permission.code) && !permissionIds.includes(permissionId)
      )) {
        throw RoleExceptions.adminPermissionsRequired();
      }

      const permissions = await tx.permission.findMany({
        where: { id: { in: permissionIds } },
        select: {
          ...permissionSelect,
          rolePermissionsByPermission: {
            where: {
              OR: [
                { roleId },
                { role: { userRolesByRole: { some: { userId: actorId } } } },
              ],
            },
            select: { roleId: true },
            take: 1,
          },
        },
        orderBy: { code: 'asc' },
      });

      if (permissions.length !== permissionIds.length) return { status: 'permission-not-found' } as const;
      if (permissions.some((permission) => permission.rolePermissionsByPermission.length === 0)) {
        return { status: 'cannot-grant' } as const;
      }

      await tx.rolePermission.deleteMany({
        where: { roleId, permissionId: { notIn: permissionIds } },
      });
      if (permissionIds.length > 0) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
          skipDuplicates: true,
        });
      }
      await this.auditLogs.record(tx, {
        actorId, action: 'ROLE_PERMISSIONS_UPDATED', entityType: 'role', entityId: roleId,
        details: { before: previous.map(({ permissionId }) => permissionId), after: permissionIds },
      });

      return {
        status: 'updated',
        permissions: permissions.map(({ id, code }) => ({ id, code })),
      } as const;
    });
  }

  private async lockRole(tx: Prisma.TransactionClient, id: string) {
    const rows = await tx.$queryRaw<{ code: string }[]>`
      SELECT code FROM roles WHERE id = ${id}::uuid FOR UPDATE
    `;
    return rows[0];
  }
}
