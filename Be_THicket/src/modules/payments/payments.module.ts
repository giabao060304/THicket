import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TicketsModule } from '../tickets/tickets.module';
import { PaymentsController } from './controllers/payments.controller';
import { PaymentsRepository } from './repositories/payments.repository';
import { PaymentsService } from './services/payments.service';
import { PayosService } from './services/payos.service';
import { VietQrService } from './services/vietqr.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule, NotificationsModule, TicketsModule], controllers: [PaymentsController],
  providers: [PaymentsRepository, PaymentsService, PayosService, VietQrService],
})
export class PaymentsModule {}
