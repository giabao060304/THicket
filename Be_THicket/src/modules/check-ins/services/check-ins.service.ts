import { Injectable } from '@nestjs/common';
import { toCursorPage } from '../../../common/utils/cursor-page';
import type { CreateCheckInDto, ListCheckInsDto } from '../dtos/request/check-in.dto';
import { CheckInsRepository } from '../repositories/check-ins.repository';

@Injectable()
export class CheckInsService {
  constructor(private readonly repository: CheckInsRepository) {}
  create(body: CreateCheckInDto, actor: string) { return this.repository.create(body, actor); }
  async list(query: ListCheckInsDto, owner?: string) {
    return toCursorPage(await this.repository.list(query, owner), query.limit);
  }
  async stats(matchId: string) {
    const rows = await this.repository.stats(matchId);
    const gates = rows.map((row) => ({ gateId: row.gateId, count: row._count._all }));
    return { matchId, count: gates.reduce((sum, gate) => sum + gate.count, 0), gates };
  }
}
