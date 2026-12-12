import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { CheckInsController } from './controllers/check-ins.controller';
import { CheckInsRepository } from './repositories/check-ins.repository';
import { CheckInsService } from './services/check-ins.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule],
  controllers: [CheckInsController],
  providers: [CheckInsRepository, CheckInsService],
})
export class CheckInsModule {}
