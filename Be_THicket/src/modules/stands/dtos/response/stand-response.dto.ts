import type { Stand } from '../../../../generated/prisma/client';

export class StandResponseDto {
  static from({ id, stadiumId, code, name, position, kind, capacity, active, gateId, createdAt, updatedAt }: Stand) {
    return { id, stadiumId, code, name, position, kind, capacity, active, gateId, createdAt, updatedAt };
  }
}
