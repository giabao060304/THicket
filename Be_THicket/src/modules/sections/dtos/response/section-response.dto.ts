import type { Section } from '../../../../generated/prisma/client';

export class SectionResponseDto {
  static from({ id, standId, code, name, position, audience, priority, capacity, active, gateId, createdAt, updatedAt }: Section) {
    return { id, standId, code, name, position, audience, priority, capacity, active, gateId, createdAt, updatedAt };
  }
}
