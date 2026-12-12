import { Injectable } from '@nestjs/common';
import { MatchSaleState, MatchState } from '../../../common/enums/booking.enums';
import { toCursorPage } from '../../../common/utils/cursor-page';
import type { FixtureDto, ListMatchesDto, RescheduleMatchDto } from '../dtos/request/match.dto';
import { MatchesRepository } from '../repositories/matches.repository';

@Injectable()
export class MatchesService {
  constructor(private readonly repository: MatchesRepository) {}
  async list(query: ListMatchesDto, publicOnly = true) {
    return toCursorPage(await this.repository.list(query, publicOnly), query.limit);
  }
  get(id: string, publicOnly = true) { return this.repository.get(id, publicOnly); }
  homeVenue() { return this.repository.homeVenue(); }
  save(body: FixtureDto, actorId: string, id?: string) { return this.repository.save(body, actorId, id); }
  status(id: string, status: MatchState, actorId: string) { return this.repository.status(id, status, actorId); }
  sale(id: string, status: MatchSaleState, actorId: string) { return this.repository.sale(id, status, actorId); }
  reschedule(id: string, body: RescheduleMatchDto, actorId: string) { return this.repository.reschedule(id, body, actorId); }
}
