import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { SeatsController } from './controllers/seats.controller';
import { SeatsRepository } from './repositories/seats.repository';
import { SeatsService } from './services/seats.service';

@Module({
  imports: [PermissionsModule],
  controllers: [SeatsController],
  providers: [SeatsRepository, SeatsService],
})
export class SeatsModule {}
