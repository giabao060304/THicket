import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { StandsController } from './controllers/stands.controller';
import { StandsRepository } from './repositories/stands.repository';
import { StandsService } from './services/stands.service';

@Module({
  imports: [PermissionsModule],
  controllers: [StandsController],
  providers: [StandsRepository, StandsService],
})
export class StandsModule {}
