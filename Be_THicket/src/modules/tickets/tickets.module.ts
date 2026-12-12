import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { TicketsController } from './controllers/tickets.controller';
import { TicketsRepository } from './repositories/tickets.repository';
import { TicketsService } from './services/tickets.service';

@Module({
  imports: [PermissionsModule], controllers: [TicketsController],
  providers: [TicketsRepository, TicketsService], exports: [TicketsService],
})
export class TicketsModule {}
