import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

export const AuthExceptions = {
  emailDeliveryUnavailable: () => new ServiceUnavailableException('Email delivery is unavailable.'),
  emailAlreadyRegistered: () => new ConflictException('Email is already registered.'),
  invalidCredentials: () => new UnauthorizedException('Invalid email or password.'),
  googleSignInUnavailable: () => new ServiceUnavailableException('Google sign-in is unavailable.'),
  invalidGoogleToken: () => new UnauthorizedException('Invalid Google ID token.'),
  googleEmailNotVerified: () => new UnauthorizedException('Google has not verified this email.'),
  emailVerificationRequired: () =>
    new UnauthorizedException('This address requires THicket email verification.'),
  emailUsesAnotherSignInMethod: () =>
    new ConflictException('This email already uses another sign-in method.'),
  invalidRefreshToken: () => new UnauthorizedException('Invalid or expired refresh token.'),
  invalidVerificationToken: () => new BadRequestException('Invalid or expired verification token.'),
  invalidResetToken: () => new BadRequestException('Invalid or expired reset token.'),
  invalidCurrentPassword: () => new UnauthorizedException('Invalid current password.'),
  accountUnavailable: () => new UnauthorizedException('Account is unavailable.'),
  bearerTokenRequired: () => new UnauthorizedException('Bearer token required.'),
  invalidBearerToken: () => new UnauthorizedException('Invalid bearer token.'),
  invalidBearerSession: () => new UnauthorizedException('Invalid bearer token session.'),
  missingPermission: () => new ForbiddenException('Missing required permission.'),
};
