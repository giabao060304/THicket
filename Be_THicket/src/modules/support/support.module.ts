import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TicketsModule } from '../tickets/tickets.module';
import { SupportController } from './controllers/support.controller';
import { SupportRepository } from './repositories/support.repository';
import { SupportService } from './services/support.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule, NotificationsModule, TicketsModule],
  controllers: [SupportController],
  providers: [SupportRepository, SupportService],
})
export class SupportModule {}
