import { ConflictException, NotFoundException } from '@nestjs/common';

export const CompetitionExceptions = {
  notFound: () => new NotFoundException('Competition not found.'),
  duplicate: () => new ConflictException('Competition code or name already exists.'),
  hasSeasons: () => new ConflictException('A competition with seasons cannot be deleted.'),
  inactive: () => new ConflictException('An inactive competition cannot be used for new seasons.'),
};
