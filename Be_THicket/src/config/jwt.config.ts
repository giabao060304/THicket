import type { JwtModuleOptions } from '@nestjs/jwt';
import { readIntegerEnv } from '../common/utils/read-integer-env';
import { ConfigurationExceptions } from '../common/exceptions/configuration.exceptions';

export function getAccessTokenTtl(): number {
  return readIntegerEnv('JWT_EXPIRES_IN_SECONDS', { defaultValue: 900, min: 1 });
}

export function getRefreshTokenTtl(): number {
  return readIntegerEnv('REFRESH_TOKEN_EXPIRES_IN_SECONDS', {
    defaultValue: 2592000,
    min: 1,
    max: 7776000,
  });
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw ConfigurationExceptions.invalidJwtSecret();
  }
  return secret;
}

export function getJwtOptions(): JwtModuleOptions {
  return {
    secret: getJwtSecret(),
    signOptions: { algorithm: 'HS256', expiresIn: getAccessTokenTtl() },
    verifyOptions: { algorithms: ['HS256'] },
  };
}
