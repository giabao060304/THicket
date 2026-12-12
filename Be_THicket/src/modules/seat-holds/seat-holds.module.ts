import { Module } from '@nestjs/common';
import { PermissionsModule } from '../../common/guards/permissions.module';
import { SeatHoldsController } from './controllers/seat-holds.controller';
import { SeatHoldsRepository } from './repositories/seat-holds.repository';
import { SeatHoldsService } from './services/seat-holds.service';

@Module({
  imports: [PermissionsModule], controllers: [SeatHoldsController],
  providers: [SeatHoldsRepository, SeatHoldsService],
})
export class SeatHoldsModule {}
