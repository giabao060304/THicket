import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

export const TeamExceptions = {
  notFound: () => new NotFoundException('Team not found.'),
  duplicateCode: () => new ConflictException('Team code already exists.'),
  invalidStadium: () => new BadRequestException('Home stadium does not exist.'),
  hasMatchHistory: () => new ConflictException('A team referenced by a match cannot be deleted.'),
};
