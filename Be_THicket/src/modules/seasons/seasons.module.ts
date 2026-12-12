import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { SeasonsController } from './controllers/seasons.controller';
import { SeasonsRepository } from './repositories/seasons.repository';
import { SeasonsService } from './services/seasons.service';

@Module({
  imports: [PermissionsModule],
  controllers: [SeasonsController],
  providers: [SeasonsRepository, SeasonsService],
})
export class SeasonsModule {}
