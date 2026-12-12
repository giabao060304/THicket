import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { CloudinaryService } from '../../infrastructure/cloudinary/cloudinary.service';
import { ImageAssetsService } from './image-assets.service';
import { ImageCleanupService } from './image-cleanup.service';
import { MediaController } from './media.controller';

@Module({
  imports: [PermissionsModule],
  controllers: [MediaController],
  providers: [CloudinaryService, ImageAssetsService, ImageCleanupService],
  exports: [ImageAssetsService],
})
export class MediaModule {}
