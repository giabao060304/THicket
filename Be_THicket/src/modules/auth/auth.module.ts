import { Module } from '@nestjs/common';
import { ThrottlerModule, minutes } from '@nestjs/throttler';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { AuthController } from './controllers/auth.controller';
import { AuthRepository } from './repositories/auth.repository';
import { AuthService } from './services/auth.service';
import { AuthMailService } from './services/auth-mail.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule, ThrottlerModule.forRoot([{ ttl: minutes(1), limit: 30 }])],
  controllers: [AuthController],
  providers: [AuthRepository, AuthService, AuthMailService],
})
export class AuthModule {}
