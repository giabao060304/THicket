import { Injectable } from '@nestjs/common';
import { OperationsExceptions } from '../../../common/exceptions/operations.exceptions';
import { toCursorPage } from '../../../common/utils/cursor-page';
import { isPrismaError } from '../../../common/utils/prisma-error';
import type { ChangeRefundDto, ListRefundsDto, RequestRefundDto } from '../dtos/request/refund.dto';
import { RefundsRepository } from '../repositories/refunds.repository';

@Injectable()
export class RefundsService {
  constructor(private readonly repository: RefundsRepository) {}
  async list(query: ListRefundsDto, owner?: string) {
    return toCursorPage(await this.repository.list(query, owner), query.limit);
  }
  get(id: string, owner?: string) { return this.repository.get(id, owner); }
  create(body: RequestRefundDto, actorId: string, behalf = false) { return this.repository.create(body, actorId, behalf); }
  async transition(id: string, body: ChangeRefundDto, actorId: string) {
    try {
      return await this.repository.transition(id, body, actorId);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw OperationsExceptions.refundReferenceTaken();
      throw error;
    }
  }
}
