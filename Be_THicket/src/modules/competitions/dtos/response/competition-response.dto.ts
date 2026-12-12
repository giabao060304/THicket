import type { Competition } from '../../../../generated/prisma/client';

export class CompetitionResponseDto {
  static from({ id, code, name, logoUrl, description, active, createdAt, updatedAt }: Competition) {
    return { id, code, name, logoUrl, description, active, createdAt, updatedAt };
  }
}
