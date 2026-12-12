import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { MediaModule } from '../media/media.module';
import { CompetitionsController } from './controllers/competitions.controller';
import { CompetitionsRepository } from './repositories/competitions.repository';
import { CompetitionsService } from './services/competitions.service';

@Module({
  imports: [PermissionsModule, MediaModule],
  controllers: [CompetitionsController],
  providers: [CompetitionsRepository, CompetitionsService],
})
export class CompetitionsModule {}
