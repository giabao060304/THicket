import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { RolesController } from './controllers/roles.controller';
import { RolesRepository } from './repositories/roles.repository';
import { RolesService } from './services/roles.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule],
  controllers: [RolesController],
  providers: [RolesRepository, RolesService],
})
export class RolesModule {}
