import { Injectable } from '@nestjs/common';
import { activeShift } from '../../../common/utils/staff-access';
import type { SearchPageDto } from '../../../common/dtos/request/search-page.dto';
import { escapeSearch } from '../../../common/utils/escape-search';
import type { ManagedUserStatus } from '../../../common/types/user-status.type';
import { ADMIN_ROLE_CODE } from '../../../common/constants/system-roles';
import { PrismaService } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import type { ListUsersDto } from '../dtos/request/list-users.dto';
import type { UpdateProfileDto } from '../dtos/request/update-profile.dto';
import { replaceImages, type ImageChange } from '../../media/image-assets';
import { publicUserSelect } from '../dtos/response/user-response.dto';
import { UserExceptions } from '../../../common/exceptions/users.exceptions';

const roleSelect = { id: true, code: true } satisfies Prisma.RoleSelect;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService, private readonly auditLogs: AuditLogsService) {}

  list({ limit, cursor, search, role, status }: ListUsersDto) {
    const term = search?.replace(/[\\%_]/g, '\\$&');
    return this.prisma.user.findMany({
      where: {
        deletedAt: null, id: cursor ? { gt: cursor } : undefined, status,
        userRolesByUser: role ? { some: { role: { code: role } } } : undefined,
        OR: term ? [
          { fullName: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
          { phone: { contains: term } },
        ] : undefined,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: publicUserSelect,
    });
  }

  find(id: string) {
    return this.prisma.user.findUnique({ where: { id, deletedAt: null }, select: publicUserSelect });
  }

  access(userId: string) {
    return this.prisma.userRole.findMany({
      where: { userId },
      select: { role: { select: { code: true, rolePermissionsByRole: {
        select: { permission: { select: { code: true } } },
      } } } },
    });
  }

  activeDuties(userId: string) {
    return this.prisma.staffAssignment.findMany({ where: { userId, ...activeShift(new Date()) },
      orderBy: { endsAt: 'asc' }, select: { duty: true, endsAt: true } });
  }

  directory({ limit, cursor, search }: SearchPageDto, roles?: string[]) {
    const term = escapeSearch(search);
    return this.prisma.user.findMany({
      where: {
        deletedAt: null, status: 'ACTIVE', id: cursor ? { gt: cursor } : undefined,
        userRolesByUser: roles ? { some: { role: { code: { in: roles } } } } : undefined,
        OR: term ? [{ fullName: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } }] : undefined,
      },
      orderBy: { id: 'asc' }, take: limit + 1, select: { id: true, fullName: true },
    });
  }

  createStaff(
    account: { email: string; fullName: string; role: string }, passwordHash: string, actorId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const [role] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM roles WHERE code = ${account.role} FOR SHARE
      `;
      if (!role) return { status: 'role-not-found' } as const;
      const missing = await tx.rolePermission.findFirst({
        where: {
          roleId: role.id,
          permission: {
            rolePermissionsByPermission: {
              none: { role: { userRolesByRole: { some: { userId: actorId } } } },
            },
          },
        },
        select: { id: true },
      });
      if (missing) return { status: 'cannot-grant' } as const;
      const user = await tx.user.create({
        data: { email: account.email, fullName: account.fullName, passwordHash, emailVerifiedAt: new Date() },
        select: publicUserSelect,
      });
      await tx.userRole.create({ data: { userId: user.id, roleId: role.id }, select: { id: true } });
      await this.auditLogs.record(tx, {
        actorId, action: 'STAFF_CREATED', entityType: 'user', entityId: user.id,
        details: { role: account.role },
      });
      return { status: 'created', user } as const;
    });
  }

  listPurchasedTickets(userId: string, limit: number, cursor?: string) {
    return this.prisma.ticket.findMany({
      where: { orderItem: { order: { customerId: userId } }, id: cursor ? { lt: cursor } : undefined },
      orderBy: { id: 'desc' },
      take: limit + 1,
      select: {
        id: true, code: true, status: true, createdAt: true,
        orderItem: { select: { unitPrice: true, order: { select: { id: true, code: true, matchId: true } } } },
      },
    });
  }

  updateProfile(id: string, data: Omit<UpdateProfileDto, 'avatarImage'>, actorId: string, image: ImageChange) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id, status: actorId === id ? 'ACTIVE' : undefined, deletedAt: null },
        data: { fullName: data.fullName, phone: data.phone, avatarUrl: data.avatarUrl },
        select: publicUserSelect,
      });
      await replaceImages(tx, { userId: id }, image);
      await this.auditLogs.record(tx, {
        actorId, action: 'USER_PROFILE_UPDATED', entityType: 'user', entityId: id,
        details: { fields: Object.entries(data).filter(([, value]) => value !== undefined).map(([key]) => key) },
      });
      return user;
    });
  }

  updateStatus(id: string, status: ManagedUserStatus, actorId: string, remove = false) {
    return this.prisma.$transaction(async (tx) => {
      const adminRoleId = status !== 'ACTIVE' ? await this.lockAdminRole(tx) : undefined;
      const previous = await tx.$queryRaw<{ status: string; emailVerifiedAt: Date | null }[]>`
        SELECT status, email_verified_at AS "emailVerifiedAt" FROM users
        WHERE id = ${id}::uuid AND deleted_at IS NULL FOR UPDATE
      `;
      if (!previous.length) throw UserExceptions.userNotFound();
      const nextStatus = !previous[0].emailVerifiedAt && status === 'ACTIVE'
        ? 'PENDING_VERIFICATION'
        : status;
      await this.ensureOtherAdmin(tx, adminRoleId, id);
      const at = new Date();
      const user = await tx.user.update({
        where: { id, deletedAt: null },
        data: { status: nextStatus, deletedAt: remove ? at : undefined },
        select: publicUserSelect,
      });
      if (status !== 'ACTIVE') {
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null, expiresAt: { gt: at } },
          data: { revokedAt: at },
        });
      }
      await this.auditLogs.record(tx, {
        actorId,
        action: remove ? 'USER_DELETED' : 'USER_STATUS_UPDATED',
        entityType: 'user',
        entityId: id,
        details: { before: { status: previous[0].status }, after: { status: nextStatus } },
      });
      return user;
    });
  }

  async listRoles(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id, deletedAt: null },
      select: { userRolesByUser: { select: { role: { select: roleSelect } }, orderBy: { role: { code: 'asc' } } } },
    });
    return user?.userRolesByUser.map(({ role }) => role) ?? null;
  }

  replaceRoles(id: string, roleIds: string[], actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const adminRoleId = await this.lockAdminRole(tx);
      const users = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE id = ${id}::uuid AND deleted_at IS NULL FOR UPDATE
      `;
      if (users.length === 0) return { status: 'user-not-found' } as const;
      if (adminRoleId && !roleIds.includes(adminRoleId)) await this.ensureOtherAdmin(tx, adminRoleId, id);
      const previous = await tx.userRole.findMany({ where: { userId: id }, select: { roleId: true } });

      if (roleIds.length > 0) {
        await tx.$queryRaw`
          SELECT id FROM roles WHERE id IN (${Prisma.join(roleIds.map((roleId) => Prisma.sql`${roleId}::uuid`))})
          ORDER BY id FOR SHARE
        `;
      }
      const roles = await tx.role.findMany({
        where: { id: { in: roleIds } },
        orderBy: { code: 'asc' },
        select: {
          ...roleSelect,
          userRolesByRole: { where: { userId: id }, select: { id: true }, take: 1 },
          rolePermissionsByRole: {
            where: {
              permission: {
                rolePermissionsByPermission: {
                  none: { role: { userRolesByRole: { some: { userId: actorId } } } },
                },
              },
            },
            select: { id: true },
            take: 1,
          },
        },
      });
      if (roles.length !== roleIds.length) return { status: 'role-not-found' } as const;
      if (roles.some((role) => !role.userRolesByRole.length && role.rolePermissionsByRole.length)) {
        return { status: 'cannot-grant' } as const;
      }

      await tx.userRole.deleteMany({ where: { userId: id, roleId: { notIn: roleIds } } });
      if (roleIds.length > 0) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId: id, roleId })),
          skipDuplicates: true,
        });
      }
      await this.auditLogs.record(tx, {
        actorId,
        action: 'USER_ROLES_UPDATED',
        entityType: 'user',
        entityId: id,
        details: { before: previous.map(({ roleId }) => roleId), after: roleIds },
      });
      return { status: 'updated', roles: roles.map(({ id, code }) => ({ id, code })) } as const;
    });
  }

  private async lockAdminRole(tx: Prisma.TransactionClient): Promise<string | undefined> {
    const [role] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM roles WHERE code = ${ADMIN_ROLE_CODE} FOR UPDATE
    `;
    return role?.id;
  }

  private async ensureOtherAdmin(tx: Prisma.TransactionClient, roleId: string | undefined, userId: string) {
    if (!roleId) return;
    const assigned = await tx.userRole.findFirst({
      where: { roleId, userId, user: { status: 'ACTIVE', deletedAt: null } },
      select: { id: true },
    });
    if (!assigned) return;
    const other = await tx.userRole.findFirst({
      where: { roleId, userId: { not: userId }, user: { status: 'ACTIVE', deletedAt: null } },
      select: { id: true },
    });
    if (!other) throw UserExceptions.lastActiveAdministrator();
  }
}
