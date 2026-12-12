import type { Prisma } from '../../../../generated/prisma/client';

const team = { select: { id: true, name: true, code: true, shortName: true, logoUrl: true } } as const;
export const matchDetailsSelect = {
  id: true, kickoffAt: true, saleStartAt: true, saleEndAt: true, status: true, saleStatus: true,
  homeTeam: team, awayTeam: team,
  stadium: { select: { id: true, name: true, address: true } },
  season: { select: { id: true, name: true, competition: { select: { id: true, name: true } } } },
} satisfies Prisma.MatchSelect;
