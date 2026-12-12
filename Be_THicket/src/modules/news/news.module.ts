import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { MediaModule } from '../media/media.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { NewsController } from './controllers/news.controller';
import { NewsRepository } from './repositories/news.repository';
import { NewsService } from './services/news.service';

@Module({
  imports: [PermissionsModule, AuditLogsModule, MediaModule],
  controllers: [NewsController],
  providers: [NewsRepository, NewsService],
})
export class NewsModule {}
