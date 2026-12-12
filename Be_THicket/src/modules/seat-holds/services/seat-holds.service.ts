import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { CreateHoldDto, CreateCounterHoldDto } from '../dtos/request/create-hold.dto';
import type { UpdateCartDto } from '../dtos/request/update-cart.dto';
import { SeatHoldsRepository } from '../repositories/seat-holds.repository';

@Injectable()
export class SeatHoldsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SeatHoldsService.name);
  private timer?: NodeJS.Timeout;
  private sweep?: Promise<void>;

  constructor(private readonly repository: SeatHoldsRepository) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => {
      this.sweep ??= this.repository.sweep().catch(() => this.logger.error('Could not release expired seat holds.'))
        .finally(() => { this.sweep = undefined; });
    }, 15_000).unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.sweep;
  }

  create(body: CreateHoldDto, actorId: string) { return this.repository.create(body, actorId, false); }
  createCounter(body: CreateCounterHoldDto, actorId: string) { return this.repository.create(body, actorId, true, body.customerId); }
  cart(matchId: string, actorId: string) { return this.repository.cart(matchId, actorId); }
  updateCart(matchId: string, actorId: string, body: UpdateCartDto) { return this.repository.updateCart(matchId, actorId, body); }
  get(id: string, actorId: string) { return this.repository.get(id, actorId); }
  cancel(id: string, actorId: string) { return this.repository.cancel(id, actorId); }
}
