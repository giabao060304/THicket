import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { MediaModule } from '../media/media.module';
import { TeamsController } from './controllers/teams.controller';
import { TeamsRepository } from './repositories/teams.repository';
import { TeamsService } from './services/teams.service';

@Module({
  imports: [PermissionsModule, MediaModule],
  controllers: [TeamsController],
  providers: [TeamsRepository, TeamsService],
})
export class TeamsModule {}
