import { Injectable } from '@nestjs/common';
import type { UserStatus } from '../../../common/types/user-status.type';
import { PrismaService } from '../../../database/prisma.service';
import type { Prisma } from '../../../generated/prisma/client';
import { publicUserSelect } from '../../users/dtos/response/user-response.dto';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';

interface NewSession {
  tokenHash: string;
  expiresAt: Date;
}

export type VerificationPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD';

const credentialsSelect = {
  id: true,
  status: true,
  deletedAt: true,
  emailVerifiedAt: true,
  passwordHash: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditLogsService) {}

  register(email: string, fullName: string, passwordHash: string, verification: NewSession) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.createCustomer(tx, { email, fullName, status: 'PENDING_VERIFICATION', passwordHash });
      await tx.verificationToken.create({
        data: { ...verification, userId: user.id, purpose: 'VERIFY_EMAIL' },
        select: { id: true },
      });
      return user;
    });
  }

  async findGoogleUser(subject: string) {
    const account = await this.prisma.authAccount.findUnique({
      where: { provider_providerSubject: { provider: 'GOOGLE', providerSubject: subject } },
      select: { userId: true },
    });
    return account?.userId;
  }

  registerGoogle(subject: string, profile: { email: string; fullName: string; avatarUrl?: string }) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.createCustomer(tx, { ...profile, status: 'ACTIVE' });
      await tx.authAccount.create({
        data: { provider: 'GOOGLE', providerSubject: subject, userId: user.id }, select: { id: true },
      });
      return user.id;
    });
  }

  findCredentials(email: string) {
    return this.prisma.user.findUnique({ where: { email }, select: credentialsSelect });
  }

  findCredentialsById(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: credentialsSelect });
  }

  async accessProfile(id: string) {
    const assignments = await this.prisma.userRole.findMany({
      where: { userId: id },
      select: { role: { select: {
        code: true,
        rolePermissionsByRole: { select: { permission: { select: { code: true } } } },
      } } },
    });
    return {
      roles: assignments.map(({ role }) => role.code).sort(),
      permissions: [...new Set(assignments.flatMap(({ role }) =>
        role.rolePermissionsByRole.map(({ permission }) => permission.code),
      ))].sort(),
    };
  }

  createSession(userId: string, session: NewSession, expectedPasswordHash?: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockUser(tx, userId, 'ACTIVE');
      if (!user || (expectedPasswordHash !== undefined && user.passwordHash !== expectedPasswordHash)) return null;
      const result = await tx.refreshToken.create({ data: { userId, ...session }, select: { id: true } });
      await this.audit.record(tx, { actorId: userId, action: 'AUTH_LOGIN', entityType: 'user', entityId: userId });
      return result.id;
    });
  }

  rotateSession(tokenHash: string, session: NewSession) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.refreshToken.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, revokedAt: true, expiresAt: true },
      });
      if (!current || current.revokedAt || current.expiresAt <= new Date()) return null;
      if (!(await this.lockUser(tx, current.userId, 'ACTIVE'))) return null;

      const now = new Date();
      const result = await tx.refreshToken.updateMany({
        where: { id: current.id, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (result.count === 0) return null;
      const next = await tx.refreshToken.create({ data: { userId: current.userId, ...session }, select: { id: true } });
      return { userId: current.userId, sessionId: next.id };
    });
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const [entry] = await tx.refreshToken.updateManyAndReturn({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
        select: { userId: true },
      });
      if (entry) {
        await this.audit.record(tx, {
          actorId: entry.userId, action: 'AUTH_LOGOUT', entityType: 'user', entityId: entry.userId,
        });
      }
    });
  }

  async revokeAll(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.lockUser(tx, userId, 'ACTIVE'))) return;
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.record(tx, { actorId: userId, action: 'AUTH_LOGOUT_ALL', entityType: 'user', entityId: userId });
    });
  }

  issueVerification(userId: string, purpose: VerificationPurpose, token: NewSession) {
    return this.prisma.$transaction(async (tx) => {
      const status = purpose === 'VERIFY_EMAIL' ? 'PENDING_VERIFICATION' : 'ACTIVE';
      if (!(await this.lockUser(tx, userId, status))) return false;
      await tx.verificationToken.updateMany({
        where: { userId, purpose, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.verificationToken.create({ data: { ...token, userId, purpose }, select: { id: true } });
      return true;
    });
  }

  consumeVerification(tokenHash: string, purpose: VerificationPurpose, passwordHash?: string) {
    return this.prisma.$transaction(async (tx) => {
      const entry = await tx.verificationToken.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, purpose: true, usedAt: true, expiresAt: true },
      });
      if (!entry || entry.purpose !== purpose || entry.usedAt || entry.expiresAt <= new Date()) return false;
      const status = purpose === 'VERIFY_EMAIL' ? 'PENDING_VERIFICATION' : 'ACTIVE';
      if (!(await this.lockUser(tx, entry.userId, status))) return false;
      const now = new Date();
      const used = await tx.verificationToken.updateMany({
        where: { id: entry.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now },
      });
      if (!used.count) return false;
      if (purpose === 'VERIFY_EMAIL') {
        await tx.user.update({
          where: { id: entry.userId }, data: { status: 'ACTIVE', emailVerifiedAt: now }, select: { id: true },
        });
        await this.audit.record(tx, {
          actorId: entry.userId, action: 'EMAIL_VERIFIED', entityType: 'user', entityId: entry.userId,
        });
      } else if (passwordHash) {
        await this.setPassword(tx, entry.userId, passwordHash, 'PASSWORD_RESET');
      }
      return true;
    });
  }

  changePassword(userId: string, expectedHash: string, passwordHash: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockUser(tx, userId, 'ACTIVE');
      if (!user || user.passwordHash !== expectedHash) return false;
      await this.setPassword(tx, userId, passwordHash, 'PASSWORD_CHANGED');
      return true;
    });
  }

  private async createCustomer(tx: Prisma.TransactionClient, profile: {
    email: string; fullName: string; status: UserStatus; passwordHash?: string; avatarUrl?: string;
  }) {
    const user = await tx.user.create({
      data: { ...profile, emailVerifiedAt: profile.status === 'ACTIVE' ? new Date() : null },
      select: publicUserSelect,
    });
    const role = await tx.role.upsert({
      where: { code: 'CUSTOMER' }, create: { code: 'CUSTOMER' }, update: {}, select: { id: true },
    });
    await tx.userRole.create({ data: { userId: user.id, roleId: role.id }, select: { id: true } });
    await this.audit.record(tx, { actorId: user.id, action: 'USER_REGISTERED', entityType: 'user', entityId: user.id });
    return user;
  }

  private async setPassword(tx: Prisma.TransactionClient, userId: string, passwordHash: string, action: string) {
    const now = new Date();
    await tx.user.update({ where: { id: userId }, data: { passwordHash }, select: { id: true } });
    await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
    await tx.verificationToken.updateMany({
      where: { userId, purpose: 'RESET_PASSWORD', usedAt: null }, data: { usedAt: now },
    });
    await this.audit.record(tx, { actorId: userId, action, entityType: 'user', entityId: userId });
  }

  private async lockUser(tx: Prisma.TransactionClient, id: string, status: UserStatus) {
    const rows = await tx.$queryRaw<{ passwordHash: string | null }[]>`
      SELECT password_hash AS "passwordHash" FROM users
      WHERE id = ${id}::uuid AND status = ${status} AND deleted_at IS NULL
        AND (${status} <> 'ACTIVE' OR email_verified_at IS NOT NULL)
      FOR UPDATE
    `;
    return rows[0];
  }
}
