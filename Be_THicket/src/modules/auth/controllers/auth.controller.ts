import { Body, Controller, Header, HttpCode, HttpStatus, Post, Req, UseGuards, UsePipes } from '@nestjs/common';
import { Throttle, ThrottlerGuard, minutes } from '@nestjs/throttler';
import { RequestValidationPipe } from '../../../common/pipes/request-validation.pipe';
import { AccessTokenGuard } from '../../../common/guards/access-token.guard';
import type { AuthenticatedRequest } from '../../../common/interfaces/authenticated-request.interface';
import { UserResponseDto } from '../../users/dtos/response/user-response.dto';
import { LoginDto } from '../dtos/request/login.dto';
import { RefreshTokenDto } from '../dtos/request/refresh-token.dto';
import { RegisterDto } from '../dtos/request/register.dto';
import { EmailDto } from '../dtos/request/email.dto';
import { ChangePasswordDto, GoogleLoginDto, ResetPasswordDto, VerificationDto } from '../dtos/request/verification.dto';
import { AuthService } from '../services/auth.service';

@Controller('auth')
@UseGuards(ThrottlerGuard)
@UsePipes(RequestValidationPipe)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  async register(@Body() body: RegisterDto) {
    return UserResponseDto.from(await this.auth.register(body));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: minutes(1) } })
  login(@Body() body: LoginDto) {
    return this.auth.login(body);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  refresh(@Body() body: RefreshTokenDto) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Body() body: RefreshTokenDto) {
    return this.auth.logout(body.refreshToken);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  logoutAll(@Req() request: AuthenticatedRequest) {
    return this.auth.logoutAll(request.actorId);
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: minutes(1) } })
  google(@Body() body: GoogleLoginDto) {
    return this.auth.googleLogin(body.idToken);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  verifyEmail(@Body() body: VerificationDto) {
    return this.auth.verifyEmail(body.token);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  resendVerification(@Body() body: EmailDto) {
    this.auth.requestEmail(body.email, 'VERIFY_EMAIL');
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  forgotPassword(@Body() body: EmailDto) {
    this.auth.requestEmail(body.email, 'RESET_PASSWORD');
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.auth.resetPassword(body.token, body.password);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  changePassword(@Body() body: ChangePasswordDto, @Req() request: AuthenticatedRequest) {
    return this.auth.changePassword(request.actorId, body.currentPassword, body.password);
  }
}
