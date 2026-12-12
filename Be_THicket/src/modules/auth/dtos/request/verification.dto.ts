import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class VerificationDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  token!: string;
}

export class ResetPasswordDto extends VerificationDto {
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class GoogleLoginDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_.-]+$/)
  @MaxLength(8192)
  idToken!: string;
}
