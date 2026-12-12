import { Injectable, type ExecutionContext } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuthExceptions } from '../exceptions/auth.exceptions';
import { JwtRequestGuard } from './jwt-request.guard';

@Injectable()
export class AccessTokenGuard extends JwtRequestGuard {
  constructor(private readonly prisma: PrismaService) { super(); }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = await this.authenticate(context);
    const { userId: id, sessionId } = request.user;
    const user = await this.prisma.user.findUnique({
      where: {
        id, status: 'ACTIVE', deletedAt: null,
        refreshTokensByUser: { some: { id: sessionId, revokedAt: null, expiresAt: { gt: new Date() } } },
      },
      select: { id: true },
    });
    if (!user) throw AuthExceptions.accountUnavailable();
    request.actorId = id;
    return true;
  }
}
