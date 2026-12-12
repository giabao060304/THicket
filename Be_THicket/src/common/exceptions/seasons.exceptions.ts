import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

export const SeasonExceptions = {
  notFound: () => new NotFoundException('Season not found.'),
  duplicateName: () => new ConflictException('This competition already has a season with that name.'),
  invalidDates: () => new BadRequestException('Provide both season dates with the end date on or after the start date.'),
  datesExcludeMatches: () => new ConflictException('An existing match falls outside the proposed season dates.'),
  invalidTransition: () => new ConflictException('Seasons can be activated from draft and ended from active.'),
  endedSeason: () => new ConflictException('An ended season is archived and cannot be edited.'),
};
