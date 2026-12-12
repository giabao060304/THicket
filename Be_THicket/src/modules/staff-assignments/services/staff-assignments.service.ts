import { Injectable } from '@nestjs/common';
import type { CursorPageDto } from '../../../common/dtos/request/cursor-page.dto';
import { toCursorPage } from '../../../common/utils/cursor-page';
import type { CreateAssignmentDto, ListAssignmentsDto, ShiftDto } from '../dtos/request/staff-assignment.dto';
import { StaffAssignmentsRepository } from '../repositories/staff-assignments.repository';

@Injectable()
export class StaffAssignmentsService {
  constructor(private readonly repository: StaffAssignmentsRepository) {}
  async list(query: ListAssignmentsDto, owner?: string) {
    return toCursorPage(await this.repository.list(query, owner), query.limit);
  }
  async gates(id: string, { limit, cursor }: CursorPageDto) {
    return toCursorPage(await this.repository.gates(id, limit, cursor), limit);
  }
  create({ matchId, ...shift }: CreateAssignmentDto, actorId: string) { return this.repository.save(matchId, shift, actorId); }
  async update(id: string, shift: ShiftDto, actorId: string) {
    const current = await this.repository.find(id);
    return this.repository.save(current.matchId, shift, actorId, id);
  }
  cancel(id: string, actorId: string) { return this.repository.cancel(id, actorId); }
  clock(id: string, actorId: string, entering: boolean) { return this.repository.clock(id, actorId, entering); }
}
