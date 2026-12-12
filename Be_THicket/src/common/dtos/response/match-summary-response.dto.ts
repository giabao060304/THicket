import type { Prisma } from '../../../generated/prisma/client';

export const matchSummarySelect = {
  id: true,
  kickoffAt: true,
  status: true,
  saleStatus: true,
  seasonId: true,
  stadiumId: true,
  homeTeamId: true,
  awayTeamId: true,
} satisfies Prisma.MatchSelect;
