import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { MatchSeatsController } from './controllers/match-seats.controller';
import { MatchSeatsRepository } from './repositories/match-seats.repository';
import { MatchSeatsService } from './services/match-seats.service';

@Module({ imports: [PermissionsModule, AuditLogsModule], controllers: [MatchSeatsController], providers: [MatchSeatsRepository, MatchSeatsService] })
export class MatchSeatsModule {}
