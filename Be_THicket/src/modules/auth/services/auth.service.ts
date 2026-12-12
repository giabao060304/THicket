import { createHash, randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { hashPassword, verifyPassword } from '../../../common/utils/password-hash';
import { isPrismaError } from '../../../common/utils/prisma-error';
import { getAccessTokenTtl, getRefreshTokenTtl } from '../../../config/jwt.config';
import { AuditLogsService } from '../../audit-logs/services/audit-logs.service';
import type { LoginDto } from '../dtos/request/login.dto';
import type { RegisterDto } from '../dtos/request/register.dto';
import type { TokenResponseDto } from '../dtos/response/token-response.dto';
import { AuthRepository, type VerificationPurpose } from '../repositories/auth.repository';
import { AuthMailService } from './auth-mail.service';
import { AuthExceptions } from '../../../common/exceptions/auth.exceptions';

function googleAvatar(value?: string): string | undefined {
  if (!value || value.length > 1000 || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.endsWith('.googleusercontent.com')) {
    return undefined;
  }
  return url.href;
}

@Injectable()
export class AuthService {
  private readonly refreshTtl = getRefreshTokenTtl();
  private readonly google = new OAuth2Client();
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly auth: AuthRepository,
    private readonly jwt: JwtService,
    private readonly mail: AuthMailService,
    private readonly audit: AuditLogsService,
  ) {}

  async register({ email, fullName, password }: RegisterDto) {
    if (!this.mail.configured) throw AuthExceptions.emailDeliveryUnavailable();
    const passwordHash = await hashPassword(password);
    const verification = this.newSession(86_400);
    let user: Awaited<ReturnType<AuthRepository['register']>>;
    try {
      user = await this.auth.register(email, fullName, passwordHash, verification.record);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw AuthExceptions.emailAlreadyRegistered();
      throw error;
    }
    void this.mail.send(email, verification.token, 'verification').catch(() => {});
    return user;
  }

  async login({ email, password }: LoginDto): Promise<TokenResponseDto> {
    const user = await this.auth.findCredentials(email);
    const verified = await verifyPassword(password, user?.passwordHash ?? null);
    if (!user || !verified || user.status !== 'ACTIVE' || user.deletedAt || !user.emailVerifiedAt) {
      await this.recordLoginFailure(user?.id);
      throw AuthExceptions.invalidCredentials();
    }

    return this.openSession(user.id, user.passwordHash ?? undefined);
  }

  async googleLogin(idToken: string): Promise<TokenResponseDto> {
    const audience = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!audience) throw AuthExceptions.googleSignInUnavailable();
    let claims: TokenPayload | undefined;
    try {
      claims = (await this.google.verifyIdToken({ idToken, audience })).getPayload();
    } catch {
      await this.recordLoginFailure();
      throw AuthExceptions.invalidGoogleToken();
    }
    if (!claims?.sub || !claims.email || !claims.email_verified) {
      await this.recordLoginFailure();
      throw AuthExceptions.googleEmailNotVerified();
    }
    let userId = await this.auth.findGoogleUser(claims.sub);
    if (!userId) {
      const email = claims.email.toLowerCase();
      if (!email.endsWith('@gmail.com') && !claims.hd) {
        throw AuthExceptions.emailVerificationRequired();
      }
      try {
        userId = await this.auth.registerGoogle(claims.sub, {
          email, fullName: (claims.name?.trim() || email).slice(0, 120), avatarUrl: googleAvatar(claims.picture),
        });
      } catch (error) {
        if (!isPrismaError(error, 'P2002')) throw error;
        userId = await this.auth.findGoogleUser(claims.sub);
        if (!userId) throw AuthExceptions.emailUsesAnotherSignInMethod();
      }
    }
    return this.openSession(userId);
  }

  async refresh(token: string): Promise<TokenResponseDto> {
    const session = this.newSession();
    const rotated = await this.auth.rotateSession(this.digestToken(token), session.record);
    if (!rotated) throw AuthExceptions.invalidRefreshToken();
    return this.tokens(rotated.userId, rotated.sessionId, session.token);
  }

  logout(token: string): Promise<void> {
    return this.auth.revokeSession(this.digestToken(token));
  }

  logoutAll(userId: string): Promise<void> {
    return this.auth.revokeAll(userId);
  }

  requestEmail(email: string, purpose: VerificationPurpose): void {
    if (!this.mail.configured) return;
    void this.sendVerification(email, purpose).catch(() => this.logger.error('Could not issue authentication email.'));
  }

  async verifyEmail(token: string): Promise<void> {
    if (!(await this.auth.consumeVerification(this.digestToken(token), 'VERIFY_EMAIL'))) {
      throw AuthExceptions.invalidVerificationToken();
    }
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const hash = await hashPassword(password);
    if (!(await this.auth.consumeVerification(this.digestToken(token), 'RESET_PASSWORD', hash))) {
      throw AuthExceptions.invalidResetToken();
    }
  }

  async changePassword(userId: string, currentPassword: string, password: string): Promise<void> {
    const user = await this.auth.findCredentialsById(userId);
    if (!(await verifyPassword(currentPassword, user?.passwordHash ?? null)) || !user?.passwordHash) {
      throw AuthExceptions.invalidCurrentPassword();
    }
    if (!(await this.auth.changePassword(userId, user.passwordHash, await hashPassword(password)))) {
      throw AuthExceptions.invalidCurrentPassword();
    }
  }

  private async openSession(userId: string, expectedPasswordHash?: string): Promise<TokenResponseDto> {
    const session = this.newSession();
    const sessionId = await this.auth.createSession(userId, session.record, expectedPasswordHash);
    if (!sessionId) {
      await this.recordLoginFailure(userId);
      throw AuthExceptions.accountUnavailable();
    }
    return this.tokens(userId, sessionId, session.token);
  }

  private recordLoginFailure(userId?: string): Promise<void> {
    return this.audit.record(undefined, {
      actorId: userId ?? null, action: 'AUTH_LOGIN_FAILED', entityType: 'user',
      entityId: userId ?? null, result: 'FAILURE',
    }).catch(() => {});
  }

  private async sendVerification(email: string, purpose: VerificationPurpose): Promise<void> {
    const user = await this.auth.findCredentials(email);
    if (!user) return;
    const verification = this.newSession(purpose === 'VERIFY_EMAIL' ? 86_400 : 900);
    if (await this.auth.issueVerification(user.id, purpose, verification.record)) {
      await this.mail.send(email, verification.token, purpose === 'VERIFY_EMAIL' ? 'verification' : 'reset');
    }
  }

  private newSession(ttl = this.refreshTtl) {
    const token = randomBytes(32).toString('base64url');
    return {
      token,
      record: {
        tokenHash: this.digestToken(token),
        expiresAt: new Date(Date.now() + ttl * 1000),
      },
    };
  }

  private digestToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async tokens(userId: string, sessionId: string, refreshToken: string): Promise<TokenResponseDto> {
    const [accessToken, profile] = await Promise.all([
      this.jwt.signAsync({ sub: userId, sid: sessionId }),
      this.auth.accessProfile(userId),
    ]);
    return { accessToken, refreshToken, tokenType: 'Bearer', expiresIn: getAccessTokenTtl(), refreshExpiresIn: this.refreshTtl, ...profile };
  }
}
