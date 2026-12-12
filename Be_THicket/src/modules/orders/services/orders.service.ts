import { Injectable } from '@nestjs/common';
import { BookingExceptions } from '../../../common/exceptions/booking.exceptions';
import { OrderChannel } from '../../../common/enums/booking.enums';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { counterWorkScope } from '../../../common/utils/staff-access';
import type { CreateOrderDto, ListOrdersDto } from '../dtos/request/order.dto';
import { orderActorScope, OrdersRepository } from '../repositories/orders.repository';

@Injectable()
export class OrdersService {
  constructor(private readonly repository: OrdersRepository) {}

  async list(query: ListOrdersDto, actorId?: string) {
    return toCursorPage(await this.repository.list(query, actorId ? orderActorScope(actorId) : {}), query.limit);
  }
  async listCounter(query: ListOrdersDto, staffId: string) {
    return toCursorPage(await this.repository.list({ ...query, channel: OrderChannel.COUNTER }, counterWorkScope(staffId)), query.limit);
  }
  get(id: string, actorId: string) { return this.repository.get(id, actorId); }
  cancel(id: string, actorId: string) { return this.repository.cancel(id, actorId); }

  async create(data: CreateOrderDto, actorId: string) {
    const result = await this.repository.prepare(data, actorId, true);
    if (!result.order) throw BookingExceptions.holdInactive();
    return result.order;
  }

  async quote(data: CreateOrderDto, actorId: string) {
    const result = await this.repository.prepare(data, actorId, false);
    if (!result.quote) throw BookingExceptions.holdInactive();
    return result.quote;
  }
}
