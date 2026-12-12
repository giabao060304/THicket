import type { Team } from '../../../../generated/prisma/client';

export class TeamResponseDto {
  static from({ id, code, name, logoUrl, description, active, shortName, homeStadiumId, createdAt, updatedAt }: Team) {
    return { id, code, name, logoUrl, description, active, shortName, homeStadiumId, createdAt, updatedAt };
  }
}
