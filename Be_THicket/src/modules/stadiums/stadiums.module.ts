import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { MediaModule } from '../media/media.module';
import { StadiumsController } from './controllers/stadiums.controller';
import { StadiumsRepository } from './repositories/stadiums.repository';
import { StadiumsService } from './services/stadiums.service';

@Module({
  imports: [PermissionsModule, MediaModule],
  controllers: [StadiumsController],
  providers: [StadiumsRepository, StadiumsService],
})
export class StadiumsModule {}
