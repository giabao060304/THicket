import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { SectionsController } from './controllers/sections.controller';
import { SectionsRepository } from './repositories/sections.repository';
import { SectionsService } from './services/sections.service';

@Module({
  imports: [PermissionsModule],
  controllers: [SectionsController],
  providers: [SectionsRepository, SectionsService],
})
export class SectionsModule {}
