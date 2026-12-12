import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { NotificationsController } from './controllers/notifications.controller';
import { NotificationsRepository } from './repositories/notifications.repository';
import { NotificationsService } from './services/notifications.service';

@Module({
  imports: [PermissionsModule], controllers: [NotificationsController],
  providers: [NotificationsRepository, NotificationsService], exports: [NotificationsService],
})
export class NotificationsModule {}
