import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { PromotionsModule } from '../promotions/promotions.module';
import { OrdersController } from './controllers/orders.controller';
import { OrdersRepository } from './repositories/orders.repository';
import { OrdersService } from './services/orders.service';

@Module({
  imports: [PermissionsModule, PromotionsModule], controllers: [OrdersController],
  providers: [OrdersRepository, OrdersService],
})
export class OrdersModule {}
