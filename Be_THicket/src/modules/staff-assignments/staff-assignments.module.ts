import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StaffAssignmentsController } from './controllers/staff-assignments.controller';
import { StaffAssignmentsRepository } from './repositories/staff-assignments.repository';
import { StaffAssignmentsService } from './services/staff-assignments.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule, NotificationsModule],
  controllers: [StaffAssignmentsController],
  providers: [StaffAssignmentsRepository, StaffAssignmentsService],
})
export class StaffAssignmentsModule {}
