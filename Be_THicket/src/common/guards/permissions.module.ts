import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { PrismaModule } from '../../database/prisma.module';
import { AccessTokenGuard } from './access-token.guard';
import { PermissionsGuard } from './permissions.guard';
import { JwtAccessStrategy } from './jwt-access.strategy';

@Module({
  imports: [PrismaModule, PassportModule.register({ session: false })],
  providers: [JwtAccessStrategy, AccessTokenGuard, PermissionsGuard],
  exports: [AccessTokenGuard, PermissionsGuard, PrismaModule],
})
export class PermissionsModule {}
