import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { MatchesController } from './controllers/matches.controller';
import { MatchesRepository } from './repositories/matches.repository';
import { MatchesService } from './services/matches.service';

@Module({ imports: [PermissionsModule, AuditLogsModule, NotificationsModule], controllers: [MatchesController], providers: [MatchesRepository, MatchesService] })
export class MatchesModule {}
