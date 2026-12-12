import { Injectable } from '@nestjs/common';
import { toCursorPage } from '../../../common/utils/cursor-page';
import type { MatchPriceDto, MatchSeatPageDto } from '../dtos/request/match-seat.dto';
import { MatchSeatResponseDto, StadiumLayoutResponseDto } from '../dtos/response/match-seat-response.dto';
import { MatchSeatsRepository } from '../repositories/match-seats.repository';

@Injectable()
export class MatchSeatsService {
  constructor(private readonly repository: MatchSeatsRepository) {}
  async list(matchId: string, query: MatchSeatPageDto) {
    const { items, nextCursor } = toCursorPage(await this.repository.list(matchId, query), query.limit);
    return { items: items.map(MatchSeatResponseDto.from), nextCursor };
  }
  prices(id: string) { return this.repository.prices(id); }
  async layout(id: string) {
    const { stadium, availability, maxPerOrder } = await this.repository.layout(id);
    return { ...StadiumLayoutResponseDto.from(stadium, availability), maxPerOrder };
  }
  async homeLayout() { return { ...StadiumLayoutResponseDto.from(await this.repository.homeLayout(), []), maxPerOrder: 6 }; }
  async zones(id: string) {
    const layout = await this.layout(id);
    return { items: layout.stands.flatMap((stand) => stand.sections.map((section) => ({
      id: section.id, stand: stand.code, section: section.code, name: section.name,
      capacity: section.capacity, available: section.available, hasPrice: section.prices.length > 0,
    }))), nextCursor: null };
  }
  generate(id: string, sections: string[], actorId: string) {
    return this.repository.generate(id, sections.map((section) => section.toLowerCase()), actorId);
  }
  savePrice(id: string, body: MatchPriceDto, actorId: string) { return this.repository.savePrice(id, body, actorId); }
  lock(id: string, seatId: string, lock: boolean, actorId: string) { return this.repository.setLock(id, seatId, lock, actorId); }
}
