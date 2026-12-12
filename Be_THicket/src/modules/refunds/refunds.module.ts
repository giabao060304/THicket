import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RefundsController } from './controllers/refunds.controller';
import { RefundsRepository } from './repositories/refunds.repository';
import { RefundsService } from './services/refunds.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule, NotificationsModule],
  controllers: [RefundsController],
  providers: [RefundsRepository, RefundsService],
})
export class RefundsModule {}
