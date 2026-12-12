import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../database/prisma.service';
import { RequireAnyPermission } from '../decorators/require-any-permission.decorator';
import { AuthExceptions } from '../exceptions/auth.exceptions';
import { STAFF_ROLE_CODE } from '../constants/system-roles';
import { activeShift, dutiesForPermissions, STAFF_WORKSPACE_PERMISSION } from '../utils/staff-access';
import { JwtRequestGuard } from './jwt-request.guard';

@Injectable()
export class PermissionsGuard extends JwtRequestGuard {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) { super(); }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = await this.authenticate(context);
    const { userId, sessionId } = request.user;

    const permissions = this.reflector.getAllAndOverride(RequireAnyPermission, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!permissions?.length || !(await this.hasPermission(userId, sessionId, permissions))) {
      throw AuthExceptions.missingPermission();
    }

    request.actorId = userId;
    return true;
  }

  private async hasPermission(userId: string, sessionId: string, codes: readonly string[]): Promise<boolean> {
    const now = new Date();
    const duties = dutiesForPermissions(codes);
    const staffRole = { userRolesByUser: { some: { role: { code: STAFF_ROLE_CODE } } } };
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        status: 'ACTIVE',
        deletedAt: null,
        refreshTokensByUser: { some: { id: sessionId, revokedAt: null, expiresAt: { gt: now } } },
        OR: [
          { userRolesByUser: { some: { role: { code: { not: STAFF_ROLE_CODE },
            rolePermissionsByRole: { some: { permission: { code: { in: [...codes] } } } },
          } } } },
          ...(codes.includes(STAFF_WORKSPACE_PERMISSION) ? [staffRole] : []),
          ...(duties.length ? [{ ...staffRole,
            staffAssignmentsByUser: { some: { ...activeShift(now), duty: { in: duties } } },
          }] : []),
        ],
      },
      select: { id: true },
    });

    return user !== null;
  }
}
