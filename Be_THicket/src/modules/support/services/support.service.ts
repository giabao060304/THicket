import { Injectable } from '@nestjs/common';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { SupportState } from '../../../common/enums/operations.enums';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { supportWorkScope } from '../../../common/utils/staff-access';
import { TicketsService } from '../../tickets/services/tickets.service';
import type { CreateSupportDto, ListSupportDto, SupportStatusDto } from '../dtos/request/support.dto';
import { SupportRepository } from '../repositories/support.repository';

@Injectable()
export class SupportService {
  constructor(private readonly repository: SupportRepository, private readonly tickets: TicketsService) {}
  async list(query: ListSupportDto, actorId?: string, assigned = false) {
    const scope = !actorId ? {} : assigned ? supportWorkScope(actorId) : { customerId: actorId };
    return toCursorPage(await this.repository.list(query, scope), query.limit);
  }
  get(id: string, actorId?: string) { return this.repository.get(id, actorId ? this.participant(actorId) : {}); }
  order(id: string, staffId?: string) { return this.repository.order(id, staffId); }
  async messages(id: string, query: CursorPageDto, actorId?: string) {
    return toCursorPage(await this.repository.messages(id, actorId ? this.participant(actorId) : {}, query.limit, query.cursor), query.limit);
  }
  create(body: CreateSupportDto, actorId: string) { return this.repository.create(body, actorId); }
  message(id: string, actorId: string, body: string) { return this.repository.addMessage(id, actorId, body); }
  assign(id: string, userId: string, actorId: string) { return this.repository.assign(id, userId, actorId); }
  update(id: string, actorId: string, body: SupportStatusDto, manager = false) {
    return this.repository.transition(id, actorId, manager ? {} : supportWorkScope(actorId), body);
  }
  reopen(id: string, actorId: string) {
    return this.repository.transition(id, actorId, { customerId: actorId }, { status: SupportState.OPEN });
  }
  async resendTicket(id: string, ticketId: string, actorId: string) {
    const customerId = await this.repository.ticketRecipient(id, ticketId, actorId);
    await this.tickets.email(ticketId, customerId);
  }
  private participant(actorId: string) { return { OR: [{ customerId: actorId }, supportWorkScope(actorId)] }; }
}
