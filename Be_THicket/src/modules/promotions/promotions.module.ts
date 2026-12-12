import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { PromotionsController } from './controllers/promotions.controller';
import { PromotionsRepository } from './repositories/promotions.repository';
import { PromotionsService } from './services/promotions.service';

@Module({
  imports: [PermissionsModule], controllers: [PromotionsController],
  providers: [PromotionsRepository, PromotionsService], exports: [PromotionsService],
})
export class PromotionsModule {}
