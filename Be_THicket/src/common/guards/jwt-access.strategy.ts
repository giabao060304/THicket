import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { isUUID } from 'class-validator';
import { Strategy } from 'passport-jwt';
import { getJwtSecret } from '../../config/jwt.config';
import { AuthExceptions } from '../exceptions/auth.exceptions';
import type { AccessTokenPrincipal, AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

export const jwtAccessStrategy = 'thicket-jwt';

export function readBearerToken(request: Pick<AuthenticatedRequest, 'headers'>): string | null {
  return /^Bearer ([^\s]+)$/i.exec(request.headers.authorization ?? '')?.[1] ?? null;
}

@Injectable()
export class JwtAccessStrategy extends PassportStrategy(Strategy, jwtAccessStrategy) {
  constructor() {
    super({ jwtFromRequest: readBearerToken, secretOrKey: getJwtSecret(), algorithms: ['HS256'] });
  }

  validate(payload: { sub?: unknown; sid?: unknown } | null): AccessTokenPrincipal {
    const { sub, sid } = payload ?? {};
    if (typeof sub !== 'string' || !isUUID(sub) || typeof sid !== 'string' || !isUUID(sid)) {
      throw AuthExceptions.invalidBearerSession();
    }
    return { userId: sub, sessionId: sid };
  }
}
