import { BadRequestException } from '@nestjs/common';

export const CatalogExceptions = {
  emptyUpdate: () => new BadRequestException('Provide at least one field to update.'),
};
