import type { Prisma } from '../../../generated/prisma/client';

export const seasonSummarySelect = {
  id: true, competitionId: true, name: true, startsOn: true, endsOn: true, status: true,
} satisfies Prisma.SeasonSelect;

type SeasonSummary = Prisma.SeasonGetPayload<{ select: typeof seasonSummarySelect }>;

export function toSeasonSummary({ id, competitionId, name, startsOn, endsOn, status }: SeasonSummary) {
  return {
    id, competitionId, name, status,
    startsOn: startsOn?.toISOString().slice(0, 10) ?? null,
    endsOn: endsOn?.toISOString().slice(0, 10) ?? null,
  };
}
