import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthExceptions } from '../exceptions/auth.exceptions';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';
import { jwtAccessStrategy, readBearerToken } from './jwt-access.strategy';

export class JwtRequestGuard extends AuthGuard(jwtAccessStrategy) {
  protected async authenticate(context: ExecutionContext): Promise<AuthenticatedRequest> {
    await super.canActivate(context);
    return context.switchToHttp().getRequest<AuthenticatedRequest>();
  }

  override handleRequest<T>(error: unknown, user: T | false | null, _info: unknown, context: ExecutionContext): T {
    if (error) throw error;
    if (user) return user;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!readBearerToken(request)) throw AuthExceptions.bearerTokenRequired();
    throw AuthExceptions.invalidBearerToken();
  }
}
